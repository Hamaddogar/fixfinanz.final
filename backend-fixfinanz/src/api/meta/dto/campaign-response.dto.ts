import { ApiProperty } from '@nestjs/swagger';

export class CampaignInsightsDto {
  @ApiProperty({ description: 'Total number of impressions', example: 12500 })
  impressions: number;

  @ApiProperty({ description: 'Total reach of the campaign', example: 8900 })
  reach: number;

  @ApiProperty({ description: 'Total number of clicks', example: 350 })
  clicks: number;

  @ApiProperty({ description: 'Cost per result', example: 2.35 })
  cpr: number;

  @ApiProperty({ description: 'Click-through rate', example: 2.8 })
  ctr: number;

  @ApiProperty({ description: 'Amount spent on the campaign', example: 823.45 })
  spend: number;
}

export class CampaignDto {
  @ApiProperty({ description: 'Campaign ID', example: '23853457384537' })
  id: string;

  @ApiProperty({
    description: 'Campaign name',
    example: 'Summer Promotion 2023',
  })
  name: string;

  @ApiProperty({ description: 'Campaign objective', example: 'CONVERSIONS' })
  objective: string;

  @ApiProperty({ description: 'Campaign status', example: 'ACTIVE' })
  status: string;

  @ApiProperty({
    description: 'Start time of the campaign',
    example: '2023-06-01T00:00:00+0000',
  })
  startTime: string;

  @ApiProperty({
    description: 'End time of the campaign',
    example: '2023-06-30T23:59:59+0000',
  })
  endTime: string;

  @ApiProperty({
    description: 'Campaign insights and metrics',
    type: CampaignInsightsDto,
  })
  insights: CampaignInsightsDto;
}

export class CampaignsResponseDto {
  @ApiProperty({
    description: 'List of campaigns',
    type: [CampaignDto],
    isArray: true,
  })
  campaigns: CampaignDto[];

  @ApiProperty({ description: 'Total number of campaigns', example: 15 })
  total: number;

  @ApiProperty({ description: 'Number of campaigns per page', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Offset for pagination', example: 0 })
  offset: number;
}
