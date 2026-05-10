import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { calculateTax, DEFAULT_TAX_CONFIG, TaxConfig } from '@hotel/contracts/pricing';
import type {
  CalculateForOtaResponse,
  CalculateForOtaBatchRequest,
  CalculateForOtaBatchItemResult,
} from '@hotel/contracts/pricing';
import type { ChannelDistribution, ChannelPricingConfig } from '@hotel/contracts/channel';
import { RoomTypeWeeklyPricingService } from '../room-type-weekly-pricing/room-type-weekly-pricing.service';

interface CacheEntry {
  value: ChannelPricingConfig | null;
  expiresAt: number;
}

const MARKUP_CACHE_TTL_MS = 60_000;

@Injectable()
export class ChannelPricingService {
  private readonly logger = new Logger(ChannelPricingService.name);
  private readonly markupCache = new Map<string, CacheEntry>();
  private readonly taxCache = new Map<string, { value: TaxConfig; expiresAt: number }>();

  constructor(
    @InjectRepository(RatePlan)
    private readonly ratePlanRepository: Repository<RatePlan>,
    @InjectRepository(RoomTypeBaseRate)
    private readonly roomTypeBaseRateRepository: Repository<RoomTypeBaseRate>,
    private readonly weeklyPricingService: RoomTypeWeeklyPricingService,
    @Inject('INVENTORY_SERVICE') private readonly inventoryClient: ClientProxy,
    @Inject('CHANNEL_SERVICE') private readonly channelClient: ClientProxy,
  ) {}

  invalidateMarkupCache(ratePlanId: string, channelName: string) {
    const key = this.markupKey(ratePlanId, channelName);
    this.markupCache.delete(key);
    this.logger.debug(`[invalidateMarkupCache] cleared key=${key}`);
  }

  private markupKey(ratePlanId: string, channelName: string): string {
    return `${ratePlanId}:${channelName}`;
  }

  private async fetchMarkup(
    ratePlanId: string,
    channelName: string,
    tenantId: string,
    options: { failOnError?: boolean } = {},
  ): Promise<ChannelPricingConfig | null> {
    const key = this.markupKey(ratePlanId, channelName);
    const cached = this.markupCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    try {
      const res: any = await firstValueFrom(
        this.channelClient
          .send('channel.distribution.getByRatePlan', { ratePlanId, tenantId, channelName })
          .pipe(timeout(3000)),
      );
      const list: ChannelDistribution[] = res?.data ?? [];
      const match = list.find((d) => d.channelName === channelName && d.isActive !== false);
      const value = match?.pricingConfig ?? null;
      this.markupCache.set(key, { value, expiresAt: Date.now() + MARKUP_CACHE_TTL_MS });
      return value;
    } catch (err: any) {
      this.logger.error(
        `[fetchMarkup] NATS getByRatePlan failed for ${key}: ${err?.message ?? err}`,
      );
      if (options.failOnError) throw err;
      return null;
    }
  }

  /**
   * Pre-warm markup cache for a hotel via single NATS call.
   * Used by batch path to amortize round-trips.
   */
  async preWarmMarkupCache(
    hotelId: string,
    tenantId: string,
    options: { failOnError?: boolean } = {},
  ): Promise<ChannelDistribution[]> {
    try {
      const res: any = await firstValueFrom(
        this.channelClient
          .send('channel.distribution.listByHotel', { hotelId, tenantId, isActive: true })
          .pipe(timeout(5000)),
      );
      const items: ChannelDistribution[] = res?.data ?? [];
      const now = Date.now();
      for (const d of items) {
        this.markupCache.set(this.markupKey(d.ratePlanId, d.channelName), {
          value: d.pricingConfig ?? null,
          expiresAt: now + MARKUP_CACHE_TTL_MS,
        });
      }
      this.logger.debug(`[preWarmMarkupCache] hotel=${hotelId} cached ${items.length} markups`);
      return items;
    } catch (err: any) {
      this.logger.error(`[preWarmMarkupCache] failed for hotel=${hotelId}: ${err?.message ?? err}`);
      if (options.failOnError) throw err;
      return [];
    }
  }

  private async getHotelTaxConfig(hotelId: string): Promise<TaxConfig> {
    const cached = this.taxCache.get(hotelId);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    let value: TaxConfig = { ...DEFAULT_TAX_CONFIG };
    try {
      const response: any = await firstValueFrom(
        this.inventoryClient.send('hotels.findOne', { id: hotelId }).pipe(timeout(3000)),
      );
      const raw = response?.data?.operationSettings?.taxConfiguration;
      if (raw) {
        value = {
          vatRate: typeof raw.vatRate === 'number' ? raw.vatRate : DEFAULT_TAX_CONFIG.vatRate,
          serviceChargeRate:
            typeof raw.serviceChargeRate === 'number'
              ? raw.serviceChargeRate
              : DEFAULT_TAX_CONFIG.serviceChargeRate,
        };
      }
    } catch (err) {
      this.logger.warn(
        `[calculateForOta] Failed to fetch tax config for hotel ${hotelId}: ${(err as Error).message}, using defaults`,
      );
    }
    this.taxCache.set(hotelId, { value, expiresAt: Date.now() + MARKUP_CACHE_TTL_MS });
    return value;
  }

  async calculateForOta(
    ratePlanId: string,
    roomTypeId: string,
    hotelId: string,
    channelName: string,
    tenantId: string,
    checkInDate?: string,
    checkOutDate?: string,
    options: { failOnMissingMarkup?: boolean } = {},
  ): Promise<CalculateForOtaResponse> {
    const fromDate = checkInDate ? new Date(checkInDate) : new Date();
    const toDate = checkOutDate ? new Date(checkOutDate) : fromDate;

    const config = await this.fetchMarkup(ratePlanId, channelName, tenantId, {
      failOnError: !!options.failOnMissingMarkup,
    });

    const hasMarkup = config?.markupType != null && config?.markupValue != null;
    if (!hasMarkup && options.failOnMissingMarkup) {
      throw new Error(`Missing markup for ratePlan=${ratePlanId} channel=${channelName}`);
    }

    const taxConfig = await this.getHotelTaxConfig(hotelId);
    const applyTax = (price: number): number =>
      price > 0 ? calculateTax(price, taxConfig).grossAmount : price;

    const applyMarkup = (price: number): number => {
      if (!hasMarkup) return price;
      const markup =
        config!.markupType === 'PERCENTAGE'
          ? Math.round((price * (config!.markupValue ?? 0)) / 100)
          : (config!.markupValue ?? 0);
      let final = price + markup;
      if (config!.minRate != null && final < config!.minRate) final = config!.minRate;
      if (config!.maxRate != null && final > config!.maxRate) final = config!.maxRate;
      return final;
    };

    const applyMarkupAndTax = (price: number): number => applyTax(applyMarkup(price));

    // Resolve per-night base price: Layer 1a (weekly) → Layer 1b (room_type_base_rate weekday/weekend or flat).
    const baseRateRow = await this.roomTypeBaseRateRepository.findOne({
      where: { tenantId, hotelId, roomTypeId, isActive: true },
    });
    const flatBase = baseRateRow ? Number(baseRateRow.baseRate) : 0;
    const useWeekdayWeekend = baseRateRow?.useWeekdayWeekend ?? false;
    const weekdayRate = baseRateRow?.weekdayRate != null ? Number(baseRateRow.weekdayRate) : flatBase;
    const weekendRate = baseRateRow?.weekendRate != null ? Number(baseRateRow.weekendRate) : flatBase;
    const pickFallback = (d: Date): number => {
      if (!useWeekdayWeekend) return flatBase;
      const dow = d.getDay();
      const isWeekend = dow === 0 || dow === 5 || dow === 6;
      return isWeekend ? weekendRate : weekdayRate;
    };

    const resolveDayBase = async (d: Date): Promise<number> => {
      const iso = d.toISOString().slice(0, 10);
      const w = await this.weeklyPricingService.lookupPriceForDate(tenantId, hotelId, roomTypeId, iso);
      return w != null ? w : pickFallback(d);
    };

    const perNightPrices: Record<string, number> = {};
    const current = new Date(fromDate);
    while (current <= toDate) {
      const dayBase = await resolveDayBase(current);
      perNightPrices[current.toISOString().slice(0, 10)] = applyMarkupAndTax(dayBase);
      current.setDate(current.getDate() + 1);
    }
    const checkInStr = fromDate.toISOString().slice(0, 10);
    const checkInBase = await resolveDayBase(fromDate);
    const markup = applyMarkup(checkInBase) - checkInBase;
    const finalPrice = perNightPrices[checkInStr] ?? applyMarkupAndTax(checkInBase);
    return {
      basePrice: checkInBase,
      markup,
      finalPrice,
      markupApplied: hasMarkup ? { type: config!.markupType!, value: config!.markupValue! } : null,
      perNightPrices,
    };
  }

  async calculateForOtaBatch(
    req: CalculateForOtaBatchRequest,
  ): Promise<CalculateForOtaBatchItemResult[]> {
    const failOnMissing = !!req.failOnMissingMarkup;
    await this.preWarmMarkupCache(req.hotelId, req.tenantId, { failOnError: failOnMissing });

    const results: CalculateForOtaBatchItemResult[] = [];
    for (const item of req.items) {
      try {
        const calc = await this.calculateForOta(
          item.ratePlanId,
          item.roomTypeId,
          req.hotelId,
          item.channelName,
          req.tenantId,
          item.checkInDate,
          item.checkOutDate,
          { failOnMissingMarkup: failOnMissing },
        );
        results.push({
          ratePlanId: item.ratePlanId,
          channelName: item.channelName,
          roomTypeId: item.roomTypeId,
          ...calc,
        });
      } catch (err: any) {
        results.push({
          ratePlanId: item.ratePlanId,
          channelName: item.channelName,
          roomTypeId: item.roomTypeId,
          basePrice: 0,
          markup: 0,
          finalPrice: 0,
          markupApplied: null,
          error: err?.message ?? String(err),
        });
      }
    }
    return results;
  }

}
