import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, IsArray, ArrayNotEmpty } from 'class-validator';

export class CreateStageDto {
  @ApiProperty({ description: 'Pipeline ID this stage belongs to' })
  @IsString()
  pipeline_id: string;

  @ApiProperty({ description: 'Name of the stage' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Color for the stage', required: false })
  @IsString()
  @IsOptional()
  color?: string;

  @ApiProperty({
    description: 'Position of the stage in the pipeline',
    required: false,
  })
  @IsNumber()
  @IsOptional()
  position?: number;
}

export class UpdateStageDto extends CreateStageDto {}

export class ReorderStagesDto {
  @ApiProperty({
    description: 'Stage IDs in the desired order (index = new position)',
    type: [String],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  stageIds: string[];
}
