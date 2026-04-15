// src/modules/funnel/dto/funnel.dto.ts - UPDATED
import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  ValidateNested,
  IsObject,
  IsUUID,
  IsInt,
  Min,
  Max,
  IsBoolean,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum FunnelStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  DRAFT = 'draft',
}

export class ComponentDto {
  @ApiProperty({ description: 'Component ID' })
  @IsString()
  id: string;

  @ApiProperty({ description: 'Component type' })
  @IsString()
  type: string;

  @ApiPropertyOptional({ description: 'Component text content' })
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional({ description: 'Component level (e.g., h1, h2)' })
  @IsOptional()
  @IsString()
  level?: string;

  @ApiPropertyOptional({ description: 'Input type for input components' })
  @IsOptional()
  @IsString()
  inputType?: string;

  @ApiPropertyOptional({ description: 'Source URL for images' })
  @IsOptional()
  @IsString()
  src?: string;

  @ApiPropertyOptional({ description: 'Alt text for images' })
  @IsOptional()
  @IsString()
  alt?: string;

  @ApiPropertyOptional({ description: 'Link URL' })
  @IsOptional()
  @IsString()
  link?: string;

  @ApiPropertyOptional({ description: 'Author information' })
  @IsOptional()
  @IsString()
  author?: string;

  @ApiPropertyOptional({ description: 'Text color' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ description: 'Background color' })
  @IsOptional()
  @IsString()
  backgroundColor?: string;

  @ApiPropertyOptional({ description: 'Hover color for buttons' })
  @IsOptional()
  @IsString()
  hoverColor?: string;

  @ApiPropertyOptional({ description: 'Font size' })
  @IsOptional()
  @IsString()
  fontSize?: string;

  @ApiPropertyOptional({ description: 'Icon/emoji for buttons' })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({
    description: 'Text alignment',
    enum: ['left', 'center', 'right']
  })
  @IsOptional()
  @IsEnum(['left', 'center', 'right'])
  textAlign?: 'left' | 'center' | 'right';

  @ApiPropertyOptional({
    description: 'Options for multiple choice questions',
    type: [String]
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

   @ApiPropertyOptional({
    description: 'Icons for multiple choice options (Font Awesome)',
    type: [String]
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  optionIcons?: string[];

  @ApiPropertyOptional({
    description: 'Skip logic rules: if user selects option at index ifOption, skip to component with id skipTo',
    type: 'array',
  })
  @IsOptional()
  @IsArray()
  skipLogic?: { ifOption: number; skipTo: string }[];
}

export class StepDto {
  @ApiProperty({ description: 'Step ID' })
  @IsString()
  id: string;

  @ApiProperty({ description: 'Step title' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ description: 'Step type (landing, questions, contact, end)' })
  @IsOptional()
  @IsString()
  stepType?: string;

  @ApiProperty({ description: 'Step components', type: [ComponentDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ComponentDto)
  components: ComponentDto[];
}

// Update the FunnelSettingsDto class in your backend funnel.dto.ts

export class FunnelSettingsDto {
  @ApiPropertyOptional({
    description: 'Custom URL slug (lowercase letters, numbers, and hyphens only)',
    example: 'summer-webinar-2025'
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Custom URL can only contain lowercase letters, numbers, and hyphens'
  })
  customUrl?: string;

  @ApiPropertyOptional({
    description: 'Privacy policy text to display in funnel',
    example: 'Your data is safe with us...'
  })
  @IsOptional()
  @IsString()
  privacyPolicy?: string;

  // NEW: Privacy Policy Link fields
  @ApiPropertyOptional({
    description: 'External privacy policy URL',
    example: 'https://example.com/privacy'
  })
  @IsOptional()
  @IsString()
  privacyPolicyLink?: string;

  @ApiPropertyOptional({
    description: 'Custom text for privacy policy link',
    example: 'View our complete privacy policy'
  })
  @IsOptional()
  @IsString()
  privacyPolicyLinkText?: string;

  @ApiPropertyOptional({
    description: 'Show landing page or start directly with questions',
    default: true
  })
  @IsOptional()
  @IsBoolean()
  showLandingPage?: boolean;

  @ApiPropertyOptional({
    description: 'Show progress bar in multi-step funnels',
    default: true
  })
  @IsOptional()
  @IsBoolean()
  showProgressBar?: boolean;

  @ApiPropertyOptional({
    description: 'Custom text for next button',
    default: 'Weiter'
  })
  @IsOptional()
  @IsString()
  nextButtonText?: string;

  @ApiPropertyOptional({
    description: 'Color for next button',
    default: '#10b981'
  })
  @IsOptional()
  @IsString()
  nextButtonColor?: string;

  @ApiPropertyOptional({
    description: 'Hover color for next button',
    default: '#059669'
  })
  @IsOptional()
  @IsString()
  nextButtonHoverColor?: string;

  @ApiPropertyOptional({
    description: 'Custom text for previous button',
    default: 'Zurück'
  })
  @IsOptional()
  @IsString()
  previousButtonText?: string;

  @ApiPropertyOptional({
    description: 'Color for previous button',
    default: '#6b7280'
  })
  @IsOptional()
  @IsString()
  previousButtonColor?: string;

  @ApiPropertyOptional({
    description: 'Hover color for previous button',
    default: '#4b5563'
  })
  @IsOptional()
  @IsString()
  previousButtonHoverColor?: string;

  @ApiPropertyOptional({
    description: 'Custom text for submit button on final step',
    default: 'Jetzt Absenden'
  })
  @IsOptional()
  @IsString()
  submitButtonText?: string;

  @ApiPropertyOptional({
    description: 'Background color for submit button',
    default: '#10b981'
  })
  @IsOptional()
  @IsString()
  submitButtonColor?: string;

  @ApiPropertyOptional({
    description: 'Text color for submit button',
    default: '#ffffff'
  })
  @IsOptional()
  @IsString()
  submitButtonTextColor?: string;

  @ApiPropertyOptional({
    description: 'Hover color for submit button',
    default: '#059669'
  })
  @IsOptional()
  @IsString()
  submitButtonHoverColor?: string;
}

export class FunnelDesignDto {
  @ApiProperty({ description: 'Funnel steps', type: [StepDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StepDto)
  steps: StepDto[];

  @ApiPropertyOptional({
    description: 'Funnel settings (navigation, privacy, etc.)',
    type: FunnelSettingsDto
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => FunnelSettingsDto)
  settings?: FunnelSettingsDto;

  @ApiPropertyOptional({ description: 'Template used for the funnel' })
  @IsOptional()
  @IsString()
  templateUsed?: string;

  @ApiProperty({ description: 'Last modified timestamp' })
  @IsString()
  lastModified: string;
}

export class CreateFunnelDto {
  @ApiProperty({ description: 'Funnel name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Funnel description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Pipeline ID' })
  @IsUUID()
  pipelineId: string;

  @ApiPropertyOptional({ description: 'Stage ID' })
  @IsOptional()
  @IsUUID()
  stageId?: string;

  @ApiProperty({
    description: 'Funnel design configuration',
    type: FunnelDesignDto,
  })
  @IsObject()
  @ValidateNested()
  @Type(() => FunnelDesignDto)
  design: FunnelDesignDto;

  @ApiPropertyOptional({ description: 'Funnel status', enum: FunnelStatus })
  @IsOptional()
  @IsEnum(FunnelStatus)
  status?: FunnelStatus;
}

export class UpdateFunnelDto {
  @ApiPropertyOptional({ description: 'Funnel name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Funnel description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Pipeline ID' })
  @IsOptional()
  @IsUUID()
  pipelineId?: string;

  @ApiPropertyOptional({ description: 'Stage ID' })
  @IsOptional()
  @IsUUID()
  stageId?: string;

  @ApiPropertyOptional({
    description: 'Funnel design configuration',
    type: FunnelDesignDto,
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => FunnelDesignDto)
  design?: FunnelDesignDto;

  @ApiPropertyOptional({ description: 'Funnel status', enum: FunnelStatus })
  @IsOptional()
  @IsEnum(FunnelStatus)
  status?: FunnelStatus;
}

export class UpdateFunnelStatusDto {
  @ApiProperty({ description: 'New funnel status', enum: FunnelStatus })
  @IsEnum(FunnelStatus)
  status: FunnelStatus;
}

export class DuplicateFunnelDto {
  @ApiProperty({ description: 'New funnel name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'New funnel description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Target pipeline ID' })
  @IsOptional()
  @IsUUID()
  pipelineId?: string;

  @ApiPropertyOptional({ description: 'Target stage ID' })
  @IsOptional()
  @IsUUID()
  stageId?: string;
}

export class FunnelFilterDto {
  @ApiPropertyOptional({ description: 'Page number', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'Filter by status', enum: FunnelStatus })
  @IsOptional()
  @IsEnum(FunnelStatus)
  status?: FunnelStatus;

  @ApiPropertyOptional({ description: 'Filter by pipeline ID' })
  @IsOptional()
  @IsUUID()
  pipeline_id?: string;

  @ApiPropertyOptional({ description: 'Search term' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Sort field' })
  @IsOptional()
  @IsString()
  sortBy?: string = 'created_at';

  @ApiPropertyOptional({ description: 'Sort order', enum: ['asc', 'desc'] })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({ description: 'Filter by company ID' })
  @IsOptional()
  @IsUUID()
  company_id?: string;
}

export class TrackViewDto {
  @ApiPropertyOptional({ description: 'Step ID being viewed' })
  @IsOptional()
  @IsUUID()
  stepId?: string;

  @ApiPropertyOptional({ description: 'Visitor ID for tracking' })
  @IsOptional()
  @IsString()
  visitorId?: string;
}

export class SubmitLeadDto {
  @ApiProperty({ description: 'Lead data object' })
  @IsObject()
  leadData: Record<string, any>;

  @ApiProperty({ description: 'Step ID where lead was submitted' })
  @IsUUID()
  stepId: string;
}

export class FunnelAnalyticsQueryDto {
  @ApiPropertyOptional({ description: 'Start date for analytics' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date for analytics' })
  @IsOptional()
  @IsString()
  endDate?: string;
}

export class ExportFunnelDto {
  @ApiProperty({ description: 'Export format', enum: ['json', 'pdf'] })
  @IsEnum(['json', 'pdf'])
  format: 'json' | 'pdf';
}