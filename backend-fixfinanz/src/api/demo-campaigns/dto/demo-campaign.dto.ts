import { IsString, IsNumber, IsOptional, IsUUID, Min, Max } from 'class-validator';

export class CreateDemoCampaignDto {
  @IsString()
  name: string;

  @IsString()
  type: string;

  @IsOptional()
  @IsUUID()
  advisor_id?: string;

  @IsOptional()
  @IsString()
  ad_image?: string;

  // New budget-based logic (preferred)
  @IsNumber()
  @Min(0)
  daily_budget: number;

  // Legacy result-based field (kept for backwards compatibility)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  number_of_leads?: number;

  @IsNumber()
  @Min(0)
  cost_per_lead: number;

  @IsString()
  period: string;
}

export class UpdateDemoCampaignDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsUUID()
  advisor_id?: string;

  @IsOptional()
  @IsString()
  ad_image?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  daily_budget?: number;

  // Legacy result-based field (kept for backwards compatibility)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  number_of_leads?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost_per_lead?: number;

  @IsOptional()
  @IsString()
  period?: string;
}
