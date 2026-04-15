import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { LeadActivityType } from '../types/lead-activity.types';

export class UpdateLeadActivityDto {
  @ApiPropertyOptional({
    description: 'The ID of the customer this activity is for',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  customer_id?: string;

  @ApiPropertyOptional({
    description: 'The ID of the user who performed this activity',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  user_id?: string;

  @ApiProperty({
    description: 'The ID of the stage this activity is on',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  stage_id?: string;

  @ApiPropertyOptional({
    description: 'The title of the activity',
    example: 'Initial Contact',
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({
    description: 'The message or notes about the activity',
    example: 'Called customer to discuss their financial needs',
  })
  @IsString()
  @IsOptional()
  message?: string;

  @ApiPropertyOptional({
    description: 'The type of activity',
    enum: LeadActivityType,
    example: LeadActivityType.TELEPHONE,
  })
  @IsEnum(LeadActivityType)
  @IsOptional()
  type?: LeadActivityType;

  @ApiPropertyOptional({
    description: 'Who the activity was from',
    example: 'John Doe',
  })
  @IsString()
  @IsOptional()
  fromSource?: string;

  @ApiPropertyOptional({
    description: 'Whether the activity achieved its goal',
    example: true,
  })
  @IsBoolean()
  @IsOptional()
  achieved?: boolean;

  @ApiPropertyOptional({
    description: 'The date of the activity',
    example: '2023-01-01',
  })
  @IsDateString()
  @IsOptional()
  date?: Date;

  @ApiPropertyOptional({
    description: 'The time of the activity',
    example: '14:30',
  })
  @IsString()
  @IsOptional()
  time?: string;
}
