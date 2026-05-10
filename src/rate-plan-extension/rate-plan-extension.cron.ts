import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RatePlanExtensionService } from './rate-plan-extension.service';

@Injectable()
export class RatePlanExtensionCron {
  private readonly logger = new Logger(RatePlanExtensionCron.name);

  constructor(private readonly service: RatePlanExtensionService) {}

  @Cron('0 2 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async dailyExtend() {
    this.logger.log('Cron: daily auto-extend starting');
    try {
      const run = await this.service.extendAll('scheduled');
      this.logger.log(
        `Cron: completed run ${run.id} status=${run.status} success=${run.successCount} skipped=${run.skippedCount} failed=${run.failedCount}`,
      );
    } catch (err) {
      this.logger.error(`Cron: extendAll threw: ${err}`);
    }
  }

  @Cron(CronExpression.EVERY_1ST_DAY_OF_MONTH_AT_3AM)
  async monthlyPurge() {
    this.logger.log('Cron: purging logs > 180 days');
    await this.service.purgeOldLogs(180);
  }
}
