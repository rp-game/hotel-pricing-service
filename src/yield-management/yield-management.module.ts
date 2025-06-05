import { Module } from '@nestjs/common';
import { YieldManagementController } from './yield-management.controller';
import { YieldManagementService } from './yield-management.service';

@Module({
  controllers: [YieldManagementController],
  providers: [YieldManagementService],
  exports: [YieldManagementService],
})
export class YieldManagementModule {}
