// src/modules/funnel/funnel.types.ts - UPDATED
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum FunnelStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  DRAFT = 'draft',
}

export interface ISkipRule {
  ifOption: number;
  skipTo: string;
}

export interface IComponent {
  id: string;
  type: string;
  text?: string;
  level?: string;
  inputType?: string;
  src?: string;
  alt?: string;
  link?: string;
  author?: string;
  color?: string;
  backgroundColor?: string;
  hoverColor?: string;
  fontSize?: string;
  icon?: string;
  textAlign?: 'left' | 'center' | 'right';
  options?: string[];
  optionIcons?: string[];
  skipLogic?: ISkipRule[];
}

export interface IStep {
  id: string;
  title: string;
  stepType?: string;
  components: IComponent[];
}

export interface IFunnelSettings {
  customUrl?: string; // NEW
  privacyPolicy?: string; // NEW
  privacyPolicyLink?: string;  
  privacyPolicyLinkText?: string; 
  showLandingPage?: boolean;
  showProgressBar?: boolean; // NEW
  nextButtonText?: string; // NEW
  nextButtonColor?: string; // NEW
  nextButtonHoverColor?: string; // NEW
  previousButtonText?: string; 
  previousButtonColor?: string; 
  previousButtonHoverColor?: string; 
  submitButtonText?: string; 
  submitButtonColor?: string; 
  submitButtonTextColor?: string; 
  submitButtonHoverColor?: string; 
}

export interface IFunnelDesign {
  steps: IStep[];
  settings?: IFunnelSettings; // NEW
  templateUsed?: string;
  lastModified: string;
}

export interface IFunnel {
  id: string;
  name: string;
  description?: string;
  status: FunnelStatus;
  createdAt: string;
  updatedAt: string;
  publicLink?: string;
  shortUrl?: string;
  pipelineId: string;
  pipelineName: string;
  stageId?: string;
  stageName?: string;
  leads: number;
  views: number;
  conversions: number;
  conversionRate: number;
  advisorName?: string;
  design: IFunnelDesign;
  userId: string;
  companyId?: string;
}

export interface IFunnelAnalytics {
  funnelId: string;
  totalViews: number;
  totalLeads: number;
  conversionRate: number;
  stepAnalytics: {
    stepId: string;
    stepTitle: string;
    views: number;
    completions: number;
    dropOffRate: number;
  }[];
  timeRange: {
    startDate: string;
    endDate: string;
  };
}

export interface IFunnelPagination {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  limit: number;
}

export interface IFunnelListResponse {
  funnels: IFunnel[];
  pagination: IFunnelPagination;
}

// Swagger response models
export class ComponentResponse implements IComponent {
  @ApiProperty()
  id: string;

  @ApiProperty()
  type: string;

  @ApiPropertyOptional()
  text?: string;

  @ApiPropertyOptional()
  level?: string;

  @ApiPropertyOptional()
  inputType?: string;

  @ApiPropertyOptional()
  src?: string;

  @ApiPropertyOptional()
  alt?: string;

  @ApiPropertyOptional()
  link?: string;

  @ApiPropertyOptional()
  author?: string;

  @ApiPropertyOptional()
  color?: string;

  @ApiPropertyOptional()
  backgroundColor?: string;

  @ApiPropertyOptional()
  hoverColor?: string;

  @ApiPropertyOptional()
  fontSize?: string;

  @ApiPropertyOptional()
  icon?: string;

  @ApiPropertyOptional({ enum: ['left', 'center', 'right'] })
  textAlign?: 'left' | 'center' | 'right';

  @ApiPropertyOptional({ type: [String] })
  options?: string[];

  @ApiPropertyOptional()
  skipLogic?: ISkipRule[];
}

export class StepResponse implements IStep {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  stepType?: string;

  @ApiProperty({ type: [ComponentResponse] })
  components: IComponent[];
}

export class FunnelSettingsResponse implements IFunnelSettings {
  @ApiPropertyOptional()
  customUrl?: string;

  @ApiPropertyOptional()
  privacyPolicy?: string;

  
  @ApiPropertyOptional()
  privacyPolicyLink?: string;     

  @ApiPropertyOptional()
  privacyPolicyLinkText?: string; 

  @ApiPropertyOptional()
  showProgressBar?: boolean;

  @ApiPropertyOptional()
  nextButtonText?: string;

  @ApiPropertyOptional()
  nextButtonColor?: string;

  @ApiPropertyOptional()
  nextButtonHoverColor?: string;

  @ApiPropertyOptional()
  previousButtonText?: string;

  @ApiPropertyOptional()
  previousButtonColor?: string;

  @ApiPropertyOptional()
  previousButtonHoverColor?: string;
}

export class FunnelDesignResponse implements IFunnelDesign {
  @ApiProperty({ type: [StepResponse] })
  steps: IStep[];

  @ApiPropertyOptional({ type: FunnelSettingsResponse })
  settings?: IFunnelSettings;

  @ApiPropertyOptional()
  templateUsed?: string;

  @ApiProperty()
  lastModified: string;
}

export class FunnelResponse implements IFunnel {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty({ enum: FunnelStatus })
  status: FunnelStatus;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;

  @ApiPropertyOptional()
  publicLink?: string;

  @ApiPropertyOptional()
  shortUrl?: string;

  @ApiProperty()
  pipelineId: string;

  @ApiProperty()
  pipelineName: string;

  @ApiPropertyOptional()
  stageId?: string;

  @ApiPropertyOptional()
  stageName?: string;

  @ApiProperty()
  leads: number;

  @ApiProperty()
  views: number;

  @ApiProperty()
  conversions: number;

  @ApiProperty()
  conversionRate: number;

  @ApiProperty({ type: FunnelDesignResponse })
  design: IFunnelDesign;

  @ApiProperty()
  userId: string;

  @ApiPropertyOptional()
  companyId?: string;
}

export class FunnelPaginationResponse implements IFunnelPagination {
  @ApiProperty()
  currentPage: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  totalCount: number;

  @ApiProperty()
  limit: number;
}

export class FunnelListResponse implements IFunnelListResponse {
  @ApiProperty({ type: [FunnelResponse] })
  funnels: IFunnel[];

  @ApiProperty({ type: FunnelPaginationResponse })
  pagination: IFunnelPagination;
}

export class FunnelAnalyticsResponse implements IFunnelAnalytics {
  @ApiProperty()
  funnelId: string;

  @ApiProperty()
  totalViews: number;

  @ApiProperty()
  totalLeads: number;

  @ApiProperty()
  conversionRate: number;

  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        stepId: { type: 'string' },
        stepTitle: { type: 'string' },
        views: { type: 'number' },
        completions: { type: 'number' },
        dropOffRate: { type: 'number' },
      },
    },
  })
  stepAnalytics: {
    stepId: string;
    stepTitle: string;
    views: number;
    completions: number;
    dropOffRate: number;
  }[];

  @ApiProperty({
    type: 'object',
    properties: {
      startDate: { type: 'string' },
      endDate: { type: 'string' },
    },
  })
  timeRange: {
    startDate: string;
    endDate: string;
  };
}