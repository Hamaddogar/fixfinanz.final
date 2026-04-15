import { ApiProperty } from '@nestjs/swagger';
import { PipelineType } from '../../types/pipeline.types';

export class PipelineStageDto {
  @ApiProperty({ description: 'Stage ID' })
  id: string;

  @ApiProperty({ description: 'Stage name' })
  name: string;

  @ApiProperty({ description: 'Stage color' })
  color: string;

  @ApiProperty({ description: 'Stage position in pipeline' })
  position: number;

  @ApiProperty({ description: 'Stage creation date' })
  created_at: Date;

  @ApiProperty({ description: 'Stage last update date' })
  updated_at: Date;
}

export class PipelineWithCustomerCountDto {
  @ApiProperty({ description: 'Pipeline ID' })
  id: string;

  @ApiProperty({ description: 'Pipeline name' })
  name: string;

  @ApiProperty({ description: 'Pipeline source' })
  source: string;

  @ApiProperty({ enum: PipelineType, description: 'Pipeline type' })
  type: PipelineType;

  @ApiProperty({ description: 'Pipeline slug' })
  slug: string;

  @ApiProperty({ description: 'Company ID', required: false })
  company_id?: string;

  @ApiProperty({ type: [PipelineStageDto], description: 'Pipeline stages' })
  stages: PipelineStageDto[];

  @ApiProperty({ description: 'Number of customers in this pipeline' })
  customer_count: number;

  @ApiProperty({ description: 'Pipeline creation date' })
  created_at: Date;

  @ApiProperty({ description: 'Pipeline last update date' })
  updated_at: Date;
}

export class PipelinesWithCustomerCountResponseDto {
  @ApiProperty({
    type: [PipelineWithCustomerCountDto],
    description: 'List of pipelines with customer counts',
  })
  pipelines: PipelineWithCustomerCountDto[];

  @ApiProperty({ description: 'Total number of pipelines' })
  total_pipelines: number;

  @ApiProperty({
    description: 'Total number of customers across all pipelines',
  })
  total_customers: number;
}
