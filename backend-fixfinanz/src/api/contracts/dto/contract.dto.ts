import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsDate,
  IsBoolean,
  IsArray,
  IsOptional,
} from 'class-validator';

export class CreateContractDto {
  @ApiProperty()
  @IsString()
  company_id: string;

  @ApiProperty()
  @IsDate()
  start_of_contract: Date;

  @ApiProperty()
  @IsDate()
  expire_date: Date;

  @ApiProperty()
  @IsString()
  number: string;

  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiProperty()
  @IsString()
  payment_frequency: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  policy_template_id?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  category_id?: string;

  @ApiProperty()
  @IsNumber()
  length_of_term: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  invitation_token?: string;
}

export class UpdateContractDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  company_id?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDate()
  start_of_contract?: Date;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDate()
  expire_date?: Date;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  number?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  amount?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  payment_frequency?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  policy_template_id?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  category_id?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  length_of_term?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  invitation_token?: string;
}

export class ShareContractDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  advisor: string[];
}
