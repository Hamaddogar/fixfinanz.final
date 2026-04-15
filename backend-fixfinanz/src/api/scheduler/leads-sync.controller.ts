// src/scheduler/leads-sync.controller.ts
import {
  Controller,
  Post,
  Get,
  BadRequestException,
  Logger,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { LeadsSyncService } from './leads-sync.service';

@Controller('leads-sync')
export class LeadsSyncController {
  private readonly logger = new Logger(LeadsSyncController.name);

  constructor(private readonly leadsSyncService: LeadsSyncService) {}

  @Get('manual')
  async manualSync() {
    this.logger.log('Manual sync requested for all users');

    try {
      const result = await this.leadsSyncService.manualSyncLeads();
      return {
        message: 'Manual sync completed successfully for all users',
        ...result,
      };
    } catch (error) {
      this.logger.error('Manual sync failed:', error);
      throw new BadRequestException('Manual sync failed');
    }
  }

  @Post('campaign/:campaignId')
  async syncCampaignNow(
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    this.logger.log(`Manual campaign sync requested: ${campaignId}`);

    try {
      const processed = await this.leadsSyncService.syncSpecificCampaign(
        campaignId,
      );
      return {
        message: 'Campaign sync completed',
        campaignId,
        leadsProcessed: processed,
      };
    } catch (error) {
      this.logger.error(`Campaign sync failed for ${campaignId}:`, error);
      throw new BadRequestException('Campaign sync failed');
    }
  }

  @Get('stats')
  async getSyncStats() {
    try {
      this.logger.debug('Scheduler run after 5 menutes!');
      return await this.leadsSyncService.getSyncStats();
    } catch (error) {
      this.logger.error('Failed to fetch sync stats:', error);
      throw new BadRequestException('Failed to fetch sync statistics');
    }
  }
}
