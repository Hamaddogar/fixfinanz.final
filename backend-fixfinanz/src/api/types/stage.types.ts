import { ApiProperty } from '@nestjs/swagger';
import { IPipeline } from './pipeline.types';

export interface IStage {
  id: string;
  pipeline_id: string;
  name: string;
  color: string;
  position: number;
  created_at?: string;
  updated_at?: string;
  pipelines?: IPipeline;
}

export class StageResponse implements IStage {
  @ApiProperty()
  id: string;

  @ApiProperty()
  pipeline_id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  color: string;

  @ApiProperty()
  position: number;

  @ApiProperty()
  created_at?: string;

  @ApiProperty()
  updated_at?: string;

  @ApiProperty()
  pipelines?: IPipeline;
}
