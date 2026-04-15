import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsInt,
  Max,
  Min,
} from 'class-validator';

export class CreateCeoFormDto {
  @ApiProperty({ description: 'CEO company id (ceo_companies.id)' })
  @IsUUID()
  company_id: string;

  @ApiProperty({ description: 'Form name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'Form description', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Form steps JSON structure', type: 'array' })
  @IsArray()
  steps: any[];

  @ApiProperty({ description: 'Form settings JSON', required: false, type: Object })
  @IsObject()
  @IsOptional()
  settings?: Record<string, any>;
}

export class UpdateCeoFormDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false, type: 'array' })
  @IsArray()
  @IsOptional()
  steps?: any[];

  @ApiProperty({ required: false, type: Object })
  @IsObject()
  @IsOptional()
  settings?: Record<string, any>;
}

export class CreateSurveyDto {
  @ApiProperty({ description: 'CEO company id (ceo_companies.id)' })
  @IsUUID()
  company_id: string;

  @ApiProperty({ description: 'Form id to use (ceo_forms.id)' })
  @IsUUID()
  form_id: string;

  @ApiProperty({
    description: 'Month for this survey. If omitted, backend uses the current month (first day).',
    required: false,
    example: '2025-12-01',
  })
  @IsString()
  @IsOptional()
  month?: string;
}

export class SubmitSurveyDto {
  @ApiProperty({ description: 'Survey answers JSON', type: Object })
  @IsObject()
  responses: Record<string, any>;

  @ApiProperty({
    description: 'Anonymous dedupe key (stored in browser localStorage). One submission per key per survey.',
  })
  @IsString()
  @IsNotEmpty()
  respondent_key: string;

  @ApiProperty({ description: '1-5 star rating' })
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;
}

export class ActivateSurveyFormDto {
  @ApiProperty({ description: 'CEO company id (ceo_companies.id)' })
  @IsUUID()
  company_id: string;

  @ApiProperty({ description: 'Form id to set as active for the current month survey' })
  @IsUUID()
  form_id: string;
}

export class UpdateSurveyStatusDto {
  @ApiProperty({ enum: ['active', 'closed'] })
  @IsString()
  @IsIn(['active', 'closed'])
  status: 'active' | 'closed';
}
