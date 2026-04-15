import { ApiProperty } from '@nestjs/swagger';

export enum PipelineType {
  MANUAL = 'manual',
  PROFILE = 'profile',
  META = 'meta',
  AGENCY = 'agency',
  LEADPOOL = 'leadpool', // Only for admins
}

export enum PipelineSource {
  MANUAL = 'Manuell hinzugefügt',
  PUBLIC = 'Öffentliches Profil',
  FORM = 'Formular ( my funnel )',
  FACEBOOK = 'Facebook',
  INSTAGRAM = 'Instagram',
}

export interface IPipeline {
  id: number;
  user_id: string;
  name: string;
  source: string;
  type: PipelineType;
  slug: string;
  company_id?: number;
  created_at?: string;
  updated_at?: string;
}

export class PipelineResponse implements IPipeline {
  @ApiProperty()
  id: number;

  @ApiProperty()
  user_id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  source: string;

  @ApiProperty()
  type: PipelineType;

  @ApiProperty()
  slug: string;

  @ApiProperty({ required: false })
  company_id?: number;

  @ApiProperty()
  created_at?: string;

  @ApiProperty()
  updated_at?: string;
}
