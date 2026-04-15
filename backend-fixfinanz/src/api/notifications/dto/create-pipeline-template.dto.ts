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
import {
  NotificationCategory,
  NotificationType,
} from '@api/types/notification.types';
import { Transform } from 'class-transformer';

export class CreatePipelineTemplateDto {
  @ApiProperty({
    description: 'The notification category',
    enum: NotificationCategory,
    example: NotificationCategory.VIDEO_CONSULTATION,
  })
  @IsEnum(NotificationCategory)
  @IsNotEmpty()
  category: NotificationCategory;

  @ApiProperty({
    description: 'The notification type',
    enum: NotificationType,
    example: NotificationType.APPOINTMENT_REMINDER,
  })
  @IsEnum(NotificationType)
  @IsNotEmpty()
  type: NotificationType;

  @ApiProperty({
    description: 'The template title',
    example: 'Appointment Reminder',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'The template body content (supports HTML)',
    example:
      '<h3>Dear {customer_name},</h3><p>This is a reminder of your upcoming appointment...</p>',
  })
  @IsString()
  @IsNotEmpty()
  body: string;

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

  @ApiProperty({
    description: 'The pipeline ID this template belongs to',
    example: '728b983c-bee3-4c6f-9450-3b0bc70dd2b0',
  })
  @IsUUID()
  @IsNotEmpty()
  pipeline_id: string;

  @ApiPropertyOptional({
    description: 'Whether the template is enabled',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
