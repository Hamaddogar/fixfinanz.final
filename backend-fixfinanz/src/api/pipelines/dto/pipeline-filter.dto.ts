import { PipelineSource } from '@api/types/pipeline.types';
import { PipelineType } from '@api/types/pipeline.types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export class PipelineFilterDto {
  @ApiPropertyOptional({
    description: 'Filter by pipeline type',
    enum: PipelineType,
    example: PipelineType.MANUAL,
  })
  @IsEnum(PipelineType)
  @IsOptional()
  type?: PipelineType;

  @ApiPropertyOptional({
    description: 'Filter by pipeline source',
    enum: PipelineSource,
    example: PipelineSource.MANUAL,
  })
  @IsEnum(PipelineSource)
  @IsOptional()
  source?: PipelineSource;

  @ApiPropertyOptional({
    description: 'Filter by company ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  company_id?: string;
}
