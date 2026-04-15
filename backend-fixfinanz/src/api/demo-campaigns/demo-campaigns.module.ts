import { Module } from '@nestjs/common';
import { DemoCampaignsController } from './demo-campaigns.controller';
import { DemoCampaignsService } from './demo-campaigns.service';

@Module({
  controllers: [DemoCampaignsController],
  providers: [DemoCampaignsService],
  exports: [DemoCampaignsService],
})
export class DemoCampaignsModule {}
