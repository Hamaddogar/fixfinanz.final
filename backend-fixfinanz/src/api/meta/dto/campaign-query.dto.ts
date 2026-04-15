import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDate, IsEnum, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export enum DatePreset {
  TODAY = 'today',
  YESTERDAY = 'yesterday',
  THIS_WEEK = 'this_week',
  LAST_WEEK = 'last_week',
  THIS_MONTH = 'this_month',
  LAST_MONTH = 'last_month',
  LAST_3_MONTHS = 'last_3_months',
  THIS_YEAR = 'this_year',
  LAST_YEAR = 'last_year',
}

export class CampaignQueryDto {
  @ApiPropertyOptional({
    description: 'Facebook Ad Account ID',
    example: 'act_123456789',
  })
  @IsString()
  @IsOptional()
  adAccountId?: string;

  @ApiPropertyOptional({
    enum: DatePreset,
    description: 'Predefined date range for campaign data',
    example: DatePreset.LAST_MONTH,
  })
  @IsEnum(DatePreset)
  @IsOptional()
  datePreset?: DatePreset;

  @ApiPropertyOptional({
    description: 'Start date for custom date range (ISO format)',
    example: '2023-01-01',
  })
  @IsDate()
  @Type(() => Date)
  @IsOptional()
  sinceDate?: Date;

  @ApiPropertyOptional({
    description: 'End date for custom date range (ISO format)',
    example: '2023-01-31',
  })
  @IsDate()
  @Type(() => Date)
  @IsOptional()
  untilDate?: Date;

  @ApiPropertyOptional({
    description: 'Limit the number of results',
    example: 10,
    default: 20,
  })
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({
    description: 'Offset for pagination',
    example: 0,
    default: 0,
  })
  @IsOptional()
  offset?: number;
}
