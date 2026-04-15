import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsEnum,
  IsObject,
} from 'class-validator';

export enum Platform {
  FB = 'fb',
  IG = 'ig',
  META = 'meta',
  MANUAL = 'manual',
  FUNNEL = 'funnel',
  PROFILE = 'profile',
}

export enum LeadType {
  NORMAL = 'normal',
  CEO = 'ceo',
  ADVISOR = 'advisor',
}

export class CreateUserWithConsultantDto {
  @ApiProperty({
    description: 'First name of the user',
    example: 'John',
  })
  @IsString()
  @IsNotEmpty()
  first_name: string;

  @ApiProperty({
    description: 'Last name of the user',
    example: 'Doe',
  })
  @IsString()
  @IsNotEmpty()
  last_name: string;

  @ApiProperty({
    description: 'Email address of the user',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Phone number of the user',
    example: '+49123456789',
  })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiPropertyOptional({
    description: 'ID of the company',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  company_id?: string;

  @ApiProperty({
    description: 'ID of the pipeline',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  pipeline_id: string;

  @ApiProperty({
    description: 'ID of the stage',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  stage_id: string;

  @ApiProperty({
    description: 'ID of the consultant',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  consultant_id: string;

  @ApiPropertyOptional({
    description: 'Lead source platform',
    enum: Platform,
    example: 'ig',
  })
  @IsOptional()
  @IsEnum(Platform)
  platform?: Platform;

  @ApiPropertyOptional({
    description:
      'Additional data from lead forms (e.g., field_data from Meta leads)',
    example: {
      field_data: [
        {
          name: 'deine_maximale_-_wunschrate',
          values: ['unter_10.000 €'],
        },
        {
          name: 'wie_hoch_ist_der_geplante_betrag_für_ihre_immobilieninvestition?',
          values: ['unter_500.000€'],
        },
      ],
      ad_id: '120226412866040310',
      campaign_id: '120226412866030310',
      form_id: '1049576933760722',
    },
  })
  @IsOptional()
  @IsObject()
  additional_data?: Record<string, any>;

  @ApiPropertyOptional({
    description:
      'Lead type classification for this contact (normal, ceo, advisor). Used for reporting and conversion behaviour.',
    enum: LeadType,
    example: 'ceo',
  })
  @IsOptional()
  @IsEnum(LeadType)
  lead_type?: LeadType;
}
