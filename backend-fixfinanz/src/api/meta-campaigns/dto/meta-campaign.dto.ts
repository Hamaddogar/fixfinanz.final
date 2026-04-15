import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';

export enum MetaCampaignStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  DRAFT = 'draft',
}

export enum MetaCampaignType {
  NORMAL = 'normal',
  CEO = 'ceo',
  ADVISOR = 'advisor',
}

export class CreateMetaCampaignDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsUUID()
  pipeline_id: string;

  @IsUUID()
  stage_id: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  account_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  account_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  ads_id?: string;

  @IsOptional()
  @IsEnum(MetaCampaignStatus)
  status?: MetaCampaignStatus;

  // Lead type is required from the UI (normal / ceo / advisor), but kept optional
  // here for backward compatibility with existing clients.
  @IsOptional()
  @IsEnum(MetaCampaignType)
  type?: MetaCampaignType;
}

export class UpdateMetaCampaignDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsUUID()
  pipeline_id?: string;

  @IsOptional()
  @IsUUID()
  stage_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  account_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  account_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  ads_id?: string;

  @IsOptional()
  @IsEnum(MetaCampaignStatus)
  status?: MetaCampaignStatus;

  @IsOptional()
  @IsEnum(MetaCampaignType)
  type?: MetaCampaignType;
}
