import {
  IsString,
  IsOptional,
  IsArray,
  IsUUID,
  ArrayMaxSize,
  IsBoolean,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class UpdatePipelineTemplateDto {
  @ApiPropertyOptional({
    description: 'The template title',
    example: 'Updated Appointment Reminder',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'The template body content (supports HTML)',
    example:
      '<h3>Dear {customer_name},</h3><p>Your appointment has been updated...</p>',
  })
  @IsOptional()
  @IsString()
  body?: string;

  @ApiPropertyOptional({
    description: 'Array of CC email addresses',
    type: [String],
    example: ['admin@company.com', 'support@company.com'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(10, { message: 'Maximum 10 CC emails allowed' })
  cc_emails?: string[];

  @ApiPropertyOptional({
    description: 'ID of the email signature to append',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  @Transform(({ value }) => (value === null ? undefined : value))
  signature_id?: string;

  @ApiPropertyOptional({
    description: 'Whether the template is enabled',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
