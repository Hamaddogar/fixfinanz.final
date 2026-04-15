import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bizSdk from 'facebook-nodejs-business-sdk';
import { CampaignQueryDto, DatePreset } from './dto/campaign-query.dto';
import {
  CampaignsResponseDto,
  CampaignDto,
  CampaignInsightsDto,
} from './dto/campaign-response.dto';

@Injectable()
export class MetaService {
  private readonly logger = new Logger(MetaService.name);
  private readonly defaultAppId?: string;
  private readonly defaultAppSecret?: string;

  constructor(private configService: ConfigService) {
    this.defaultAppId = this.configService.get<string>('FACEBOOK_APP_ID');
    this.defaultAppSecret = this.configService.get<string>(
      'FACEBOOK_APP_SECRET',
    );
  }

  async getCampaigns(
    accessToken: string,
    query: CampaignQueryDto,
  ): Promise<CampaignsResponseDto> {
    try {
      const {
        adAccountId,
        datePreset = DatePreset.LAST_MONTH,
        sinceDate,
        untilDate,
        limit = 20,
        offset = 0,
      } = query;

      if (!accessToken) {
        throw new UnauthorizedException('Access token is required');
      }

      if (!adAccountId) {
        throw new BadRequestException('Ad account ID is required');
      }

      // Initialize the SDK with the provided access token
      const api = bizSdk.FacebookAdsApi.init(accessToken);
      api.setDebug(false); // Set to true to enable debug mode in development

      // Get ad account instance
      const account = new bizSdk.AdAccount(adAccountId);

      // Set up time range for insights
      const timeRange: any = { time_preset: datePreset };

      // If custom date range is provided, use it instead of preset
      if (sinceDate && untilDate) {
        delete timeRange.time_preset;
        timeRange.time_range = {
          since: sinceDate.toISOString().split('T')[0],
          until: untilDate.toISOString().split('T')[0],
        };
      }

      // Get campaigns
      const campaigns = await account.getCampaigns(
        [
          'id',
          'name',
          'objective',
          'status',
          'start_time',
          'stop_time',
          'created_time',
          'updated_time',
        ],
        {
          limit: limit,
          offset: offset,
        },
      );

      // Get total count
      const totalCount = await account.getCampaigns(['id'], {
        limit: 1,
        summary: true,
      });

      const total =
        totalCount && totalCount.length > 0
          ? totalCount[0].getSummary().get('count')
          : 0;

      // Transform the campaign data
      const campaignsList: CampaignDto[] = await Promise.all(
        campaigns.map(async (campaign) => {
          const campaignData = campaign.exportData();

          // Get insights for each campaign
          const insightsFields = [
            'impressions',
            'reach',
            'clicks',
            'cpc',
            'ctr',
            'spend',
          ];

          let insights: any[] = [];
          try {
            insights = await campaign.getInsights(insightsFields, timeRange);
          } catch (error) {
            this.logger.warn(
              `Failed to get insights for campaign ${campaignData.id}: ${error.message}`,
            );
          }

          // Format insights data
          const insightsData: CampaignInsightsDto = {
            impressions: 0,
            reach: 0,
            clicks: 0,
            cpr: 0,
            ctr: 0,
            spend: 0,
          };

          if (insights && insights.length > 0) {
            const insightData = insights[0].exportData();
            insightsData.impressions = parseInt(insightData.impressions || '0');
            insightsData.reach = parseInt(insightData.reach || '0');
            insightsData.clicks = parseInt(insightData.clicks || '0');
            insightsData.ctr = parseFloat(insightData.ctr || '0') * 100; // Convert to percentage
            insightsData.spend = parseFloat(insightData.spend || '0');

            // Calculate cost per result if we have both spend and clicks
            if (insightsData.clicks > 0) {
              insightsData.cpr = insightsData.spend / insightsData.clicks;
            }
          }

          return {
            id: campaignData.id,
            name: campaignData.name,
            objective: campaignData.objective,
            status: campaignData.status,
            startTime: campaignData.start_time,
            endTime: campaignData.stop_time,
            insights: insightsData,
          };
        }),
      );

      return {
        campaigns: campaignsList,
        total,
        limit,
        offset,
      };
    } catch (error) {
      this.logger.error(`Error fetching Facebook campaigns: ${error.message}`);
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new BadRequestException(
        `Failed to fetch campaigns: ${error.message}`,
      );
    }
  }

  async validateToken(accessToken: string): Promise<boolean> {
    try {
      if (!accessToken) {
        return false;
      }

      const api = bizSdk.FacebookAdsApi.init(accessToken);
      const fbApp = new bizSdk.FacebookAdsApi(accessToken);

      // Try to make a simple request to verify the token
      const response = await fbApp.call('GET', ['me']);

      return response && response.id ? true : false;
    } catch (error) {
      this.logger.error(`Error validating Facebook token: ${error.message}`);
      return false;
    }
  }
}
