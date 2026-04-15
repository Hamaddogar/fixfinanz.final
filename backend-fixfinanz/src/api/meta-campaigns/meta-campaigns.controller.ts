import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  Patch,
  ParseUUIDPipe,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { MetaCampaignsService } from './meta-campaigns.service';
import {
  CreateMetaCampaignDto,
  UpdateMetaCampaignDto,
} from './dto/meta-campaign.dto';
import { MetaCampaignFilterDto } from './dto/meta-campaign-filter.dto';
import { IMetaCampaign } from './types/meta-campaign.types';

@Controller('meta-campaigns')
export class MetaCampaignsController {
  constructor(private readonly metaCampaignsService: MetaCampaignsService) {}

  // Validate if a Meta ads_id is already connected to an ACTIVE internal campaign.
  // Used by the frontend to avoid creating pipelines/stages when campaign creation will fail.
  @Get('validate/ads-id')
  async validateAdsId(@Query('ads_id') adsId?: string) {
    if (!adsId) {
      throw new BadRequestException('ads_id is required');
    }
    const available = await this.metaCampaignsService.isAdsIdAvailable(adsId);
    return { available };
  }

  @Get()
  async getMetaCampaigns(
    @Query('userId') userId?: string,
    @Query(new ValidationPipe({ transform: true }))
    filters?: MetaCampaignFilterDto,
    @Query('syncMetaStatus') syncMetaStatus?: string,
  ): Promise<IMetaCampaign[]> {
    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    const shouldSyncMetaStatus = String(syncMetaStatus || '').toLowerCase() === 'true';
    return await this.metaCampaignsService.getMetaCampaigns(
      userId,
      filters,
      shouldSyncMetaStatus,
    );
  }

  @Get(':id')
  async getMetaCampaign(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('userId', ParseUUIDPipe) userId: string,
  ): Promise<IMetaCampaign> {
    return await this.metaCampaignsService.getMetaCampaign(id, userId);
  }

  @Get('status/:status')
  async getMetaCampaignsByStatus(
    @Param('status') status: string,
    @Query('userId', ParseUUIDPipe) userId: string,
  ): Promise<IMetaCampaign[]> {
    return await this.metaCampaignsService.getMetaCampaignsByStatus(
      userId,
      status,
    );
  }

  @Get('account/:accountId')
  async getMetaCampaignsByAccountId(
    @Param('accountId') accountId: string,
    @Query('userId', ParseUUIDPipe) userId: string,
  ): Promise<IMetaCampaign[]> {
    return await this.metaCampaignsService.getMetaCampaignsByAccountId(
      userId,
      accountId,
    );
  }

  @Get('customer/:customerId')
  async getMetaCampaignsByCustomer(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query('userId', ParseUUIDPipe) userId: string,
  ): Promise<IMetaCampaign[]> {
    return await this.metaCampaignsService.getMetaCampaignsByCustomer(
      userId,
      customerId,
    );
  }

  @Get('pipeline/:pipelineId')
  async getMetaCampaignsByPipeline(
    @Param('pipelineId', ParseUUIDPipe) pipelineId: string,
    @Query('userId', ParseUUIDPipe) userId: string,
  ): Promise<IMetaCampaign[]> {
    return await this.metaCampaignsService.getMetaCampaignsByPipeline(
      userId,
      pipelineId,
    );
  }

  @Post()
  async createMetaCampaign(
    @Body(ValidationPipe) createMetaCampaignDto: CreateMetaCampaignDto,
  ): Promise<IMetaCampaign> {
    return await this.metaCampaignsService.createMetaCampaign(
      createMetaCampaignDto,
    );
  }

  @Put(':id')
  async updateMetaCampaign(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('userId', ParseUUIDPipe) userId: string,
    @Body(ValidationPipe) updateMetaCampaignDto: UpdateMetaCampaignDto,
  ): Promise<IMetaCampaign> {
    return await this.metaCampaignsService.updateMetaCampaign(
      id,
      userId,
      updateMetaCampaignDto,
    );
  }

  @Patch(':id/status')
  async updateMetaCampaignStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('userId', ParseUUIDPipe) userId: string,
    @Body('status') status: string,
  ): Promise<IMetaCampaign> {
    return await this.metaCampaignsService.updateMetaCampaignStatus(
      id,
      userId,
      status,
    );
  }

  @Delete(':id')
  async deleteMetaCampaign(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    // Intentionally does NOT delete pipelines/stages/leads; only removes the campaign.
    return await this.metaCampaignsService.deleteMetaCampaign(id);
  }
}
