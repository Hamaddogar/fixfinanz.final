import {
  Controller,
  Get,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { MetaGraphService } from './meta-graph.service';
import {
  MetaCampaign,
  MetaAd,
  MetaLead,
  MetaAdAccount,
} from './types/meta-graph.types';

@Controller('meta-graph')
export class MetaGraphController {
  private readonly logger = new Logger(MetaGraphController.name);

  constructor(private readonly metaGraphService: MetaGraphService) {}

  @Get('accounts')
  async getAdAccounts(): Promise<MetaAdAccount[]> {
    this.logger.log('GET /meta-graph/accounts - Fetching ad accounts');
    try {
      return await this.metaGraphService.getAdAccounts();
    } catch (error) {
      this.logger.error('Failed to fetch ad accounts', error);
      throw new HttpException(
        'Failed to fetch ad accounts',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('accounts/:accountId')
  async getAdAccountById(
    @Param('accountId') accountId: string,
  ): Promise<MetaAdAccount> {
    this.logger.log(
      `GET /meta-graph/accounts/${accountId} - Fetching ad account details`,
    );

    if (!accountId.startsWith('act_')) {
      throw new HttpException(
        'Invalid account ID format. Should start with "act_"',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.metaGraphService.getAdAccountById(accountId);
    } catch (error) {
      this.logger.error(
        `Failed to fetch ad account details for ${accountId}`,
        error,
      );
      throw error;
    }
  }

  @Get('accounts/:accountId/campaigns')
  async getCampaigns(
    @Param('accountId') accountId: string,
    @Query('limit', new DefaultValuePipe(25), ParseIntPipe) limit: number,
  ): Promise<MetaCampaign[]> {
    this.logger.log(
      `GET /meta-graph/accounts/${accountId}/campaigns - Fetching campaigns`,
    );

    if (!accountId.startsWith('act_')) {
      throw new HttpException(
        'Invalid account ID format. Should start with "act_"',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.metaGraphService.getCampaigns(accountId, limit);
    } catch (error) {
      this.logger.error(
        `Failed to fetch campaigns for account ${accountId}`,
        error,
      );
      throw error;
    }
  }

  @Get('accounts/:accountId/campaigns/all')
  async getAllCampaigns(
    @Param('accountId') accountId: string,
  ): Promise<MetaCampaign[]> {
    this.logger.log(
      `GET /meta-graph/accounts/${accountId}/campaigns/all - Fetching all campaigns`,
    );

    if (!accountId.startsWith('act_')) {
      throw new HttpException(
        'Invalid account ID format. Should start with "act_"',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.metaGraphService.getAllCampaigns(accountId);
    } catch (error) {
      this.logger.error(
        `Failed to fetch all campaigns for account ${accountId}`,
        error,
      );
      throw error;
    }
  }

  @Get('campaigns/:campaignId')
  async getCampaignById(
    @Param('campaignId') campaignId: string,
  ): Promise<MetaCampaign> {
    this.logger.log(
      `GET /meta-graph/campaigns/${campaignId} - Fetching campaign details`,
    );

    try {
      return await this.metaGraphService.getCampaignById(campaignId);
    } catch (error) {
      this.logger.error(
        `Failed to fetch campaign details for ${campaignId}`,
        error,
      );
      throw error;
    }
  }

  @Get('campaigns/:campaignId/ads')
  async getAds(
    @Param('campaignId') campaignId: string,
    @Query('limit', new DefaultValuePipe(25), ParseIntPipe) limit: number,
  ): Promise<MetaAd[]> {
    this.logger.log(
      `GET /meta-graph/campaigns/${campaignId}/ads - Fetching ads`,
    );

    try {
      return await this.metaGraphService.getAds(campaignId, limit);
    } catch (error) {
      this.logger.error(
        `Failed to fetch ads for campaign ${campaignId}`,
        error,
      );
      throw error;
    }
  }

  @Get('accounts/:accountId/leads')
  async getLeads(
    @Param('accountId') accountId: string,
    @Query('limit', new DefaultValuePipe(200), ParseIntPipe) limit: number,
  ): Promise<MetaLead[]> {
    this.logger.log(
      `GET /meta-graph/accounts/${accountId}/leads - Fetching leads`,
    );

    if (!accountId.startsWith('act_')) {
      throw new HttpException(
        'Invalid account ID format. Should start with "act_"',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.metaGraphService.getLeads(accountId, limit);
    } catch (error) {
      this.logger.error(
        `Failed to fetch leads for account ${accountId}`,
        error,
      );
      throw error;
    }
  }

  @Get('forms/:formId/leads')
  async getLeadsByForm(
    @Param('formId') formId: string,
    @Query('limit', new DefaultValuePipe(200), ParseIntPipe) limit: number,
  ): Promise<MetaLead[]> {
    this.logger.log(
      `GET /meta-graph/forms/${formId}/leads - Fetching leads by form`,
    );

    try {
      return await this.metaGraphService.getLeadsByForm(formId, limit);
    } catch (error) {
      this.logger.error(`Failed to fetch leads for form ${formId}`, error);
      throw error;
    }
  }

  @Get('campaigns/:campaignId/insights')
  async getCampaignInsights(
    @Param('campaignId') campaignId: string,
    @Query('since') since?: string,
    @Query('until') until?: string,
  ) {
    this.logger.log(
      `GET /meta-graph/campaigns/${campaignId}/insights - Fetching campaign insights`,
    );

    const dateRange = since && until ? { since, until } : undefined;

    try {
      return await this.metaGraphService.getCampaignInsights(
        campaignId,
        dateRange,
      );
    } catch (error) {
      this.logger.error(
        `Failed to fetch insights for campaign ${campaignId}`,
        error,
      );
      throw error;
    }
  }

  @Get('ads/:adId/insights')
  async getAdInsights(
    @Param('adId') adId: string,
    @Query('since') since?: string,
    @Query('until') until?: string,
  ) {
    this.logger.log(
      `GET /meta-graph/ads/${adId}/insights - Fetching ad insights`,
    );

    const dateRange = since && until ? { since, until } : undefined;

    try {
      return await this.metaGraphService.getAdInsights(adId, dateRange);
    } catch (error) {
      this.logger.error(`Failed to fetch insights for ad ${adId}`, error);
      throw error;
    }
  }

  @Get('health')
  async healthCheck() {
    this.logger.log('GET /meta-graph/health - Health check');

    try {
      // Test the connection by fetching ad accounts
      const accounts = await this.metaGraphService.getAdAccounts();
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        accountsCount: accounts.length,
      };
    } catch (error) {
      this.logger.error('Meta Graph API health check failed', error);
      throw new HttpException(
        'Meta Graph API connection failed',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
