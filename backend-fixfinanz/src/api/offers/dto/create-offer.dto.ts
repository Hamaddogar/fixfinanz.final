import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsUUID,
} from 'class-validator';

export class CreateOfferDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  user_id: string;

  @ApiProperty({ example: 'Digitale-Neukunden für Finanzberater - 3 Monate' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ example: 1500.0 })
  @IsNumber()
  amount: number;

  @ApiPropertyOptional({ example: null, nullable: true })
  @IsOptional()
  @IsString()
  description: string | null;

  @ApiPropertyOptional({ example: '3 months' })
  @IsOptional()
  @IsString()
  duration?: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  status: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  type_monthly: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  type_onetime: boolean;

  @ApiProperty({ example: 2000.0 })
  @IsNumber()
  one_time_amount: number;

  @ApiPropertyOptional({ example: 'Kampagnen' })
  @IsOptional()
  @IsString()
  monthly_title?: string;

  @ApiPropertyOptional({ example: 'Einmaliges Technisches Setup' })
  @IsOptional()
  @IsString()
  onetime_title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  onetime_desc?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  monthly_desc?: string;
}
