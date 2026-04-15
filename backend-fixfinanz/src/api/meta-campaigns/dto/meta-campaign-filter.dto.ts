import { IsOptional, IsUUID, IsEnum, IsString } from 'class-validator';
import { MetaCampaignStatus, MetaCampaignType } from './meta-campaign.dto';

export class MetaCampaignFilterDto {
  @IsOptional()
  @IsEnum(MetaCampaignStatus)
  status?: MetaCampaignStatus;

  @IsOptional()
  @IsUUID()
  customer_id?: string;

  @IsOptional()
  @IsUUID()
  pipeline_id?: string;

  @IsOptional()
  @IsUUID()
  stage_id?: string;

  @IsOptional()
  @IsString()
  account_id?: string;

  @IsOptional()
  @IsString()
  account_name?: string;

  @IsOptional()
  @IsString()
  ads_id?: string;

  @IsOptional()
  @IsEnum(MetaCampaignType)
  type?: MetaCampaignType;
}
