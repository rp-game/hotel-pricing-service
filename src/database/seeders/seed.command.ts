import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from '../../app.module';
import { SeedingModule } from './seeding.module';
import { PricingSeeder } from './pricing.seeder';

interface SeedOptions {
  fresh?: boolean;
  reset?: boolean;
  entity?: string;
  env?: string;
}

class SeedCommand {
  private readonly logger = new Logger(SeedCommand.name);

  async execute(options: SeedOptions = {}): Promise<void> {
    this.logger.log('🌱 Starting Pricing Service database seeding...');

    try {
      // Bootstrap NestJS application
      const app = await NestFactory.create(AppModule, {
        logger: ['error', 'warn', 'log']
      });

      // Import seeding module to get seeders
      const seedingModule = await app.select(SeedingModule);

      const pricingSeeder = seedingModule.get(PricingSeeder);

      // Execute seeders
      if (!options.entity || options.entity === 'pricing') {
        await pricingSeeder.run(options);
      }

      this.logger.log('✅ Pricing Service seeding completed successfully');

      await app.close();
    } catch (error) {
      this.logger.error('❌ Seeding failed:', error.message);
      this.logger.error(error.stack);
      process.exit(1);
    }
  }
}

// CLI execution
async function main() {
  const args = process.argv.slice(2);
  const options: SeedOptions = {};

  // Parse command line arguments
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--fresh':
        options.fresh = true;
        break;
      case '--reset':
        options.reset = true;
        break;
      case '--entity':
        options.entity = args[i + 1];
        i++; // Skip next argument as it's the value
        break;
      case '--env':
        options.env = args[i + 1];
        i++; // Skip next argument as it's the value
        break;
    }
  }

  const seedCommand = new SeedCommand();
  await seedCommand.execute(options);
}

// Only run if this file is executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { SeedCommand };