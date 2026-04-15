import {
  IsString,
  IsOptional,
  IsArray,
  IsEmail,
  IsUUID,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTemplateDto {
  @ApiProperty({ required: false, description: 'Template title' })
  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'Title cannot be empty' })
  title?: string;

  @ApiProperty({ required: false, description: 'Template body content' })
  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'Body cannot be empty' })
  body?: string;

  @ApiProperty({ required: false, description: 'List of CC email addresses' })
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true, message: 'Invalid email format' })
  cc_emails?: string[];

  @ApiProperty({ required: false, description: 'Email signature ID' })
  @IsOptional()
  @IsUUID()
  signature_id?: string;
}
