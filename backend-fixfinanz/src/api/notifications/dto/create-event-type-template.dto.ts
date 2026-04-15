import {
  IsString,
  IsNotEmpty,
  IsArray,
  IsOptional,
  IsUUID,
  ArrayMaxSize,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType } from '@api/types/notification.types';
import { Transform } from 'class-transformer';

export class CreateEventTypeTemplateDto {
  @ApiProperty({
    description: 'The notification type',
    enum: NotificationType,
    example: NotificationType.APPOINTMENT_CONFIRMATION,
  })
  @IsEnum(NotificationType)
  @IsNotEmpty()
  type: NotificationType;

  @ApiProperty({
    description: 'The template title / email subject',
    example: 'Terminbestätigung',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'The template body content (supports HTML)',
    example: '<p>Hallo [customer_name], Ihr Termin wurde bestätigt.</p>',
  })
  @IsString()
  @IsNotEmpty()
  body: string;

  @ApiPropertyOptional({
    description: 'Array of CC email addresses',
    type: [String],
    example: ['admin@company.com'],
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
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
