import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PipelineType, PipelineSource } from '@api/types/pipeline.types';

export class CreatePipelineDto {
  @ApiProperty({ description: 'Name of the pipeline' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Source of the pipeline' })
  @IsEnum(PipelineSource)
  source: PipelineSource;

  @ApiProperty({
    description: 'Type of the pipeline',
    enum: ['manual', 'profile', 'meta', 'agency', 'leadpool'],
    example: 'manual',
    default: 'manual',
  })
  @IsEnum(PipelineType)
  type: PipelineType;

  @ApiProperty({
    description: 'Company ID associated with the pipeline',
    required: false,
  })
  @IsString()
  @IsOptional()
  company_id?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  target_user_id?: string;
}

export class UpdatePipelineDto extends CreatePipelineDto {}
