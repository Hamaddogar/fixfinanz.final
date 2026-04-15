import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsUUID, IsOptional, IsEmail } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({
    description: 'Receiver user ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  receiver_id: string;

  @ApiProperty({
    description: 'Message content',
    example: 'Hello, I need financial advice',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiProperty({
    description: 'Advisor ID (optional)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  advisor_id?: string;

  @ApiProperty({
    description: 'Message type',
    example: 'text',
    default: 'text',
    required: false,
  })
  @IsString()
  @IsOptional()
  message_type?: string;
}

export class SendMessageFromProfileDto {
  @ApiProperty({
    description: 'Advisor/User ID to send message to',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  advisor_id: string;

  @ApiProperty({
    description: 'Message content',
    example: 'I am interested in your financial advisory services',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiProperty({
    description: 'Message type',
    example: 'text',
    default: 'text',
    required: false,
  })
  @IsString()
  @IsOptional()
  message_type?: string;

  @ApiProperty({
    description: 'Sender first name (for guest users)',
    example: 'John',
    required: false,
  })
  @IsString()
  @IsOptional()
  first_name?: string;

  @ApiProperty({
    description: 'Sender last name (for guest users)',
    example: 'Doe',
    required: false,
  })
  @IsString()
  @IsOptional()
  last_name?: string;

  @ApiProperty({
    description: 'Sender email (for guest users)',
    example: 'john.doe@example.com',
    required: false,
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({
    description: 'Sender phone (for guest users)',
    example: '+491234567890',
    required: false,
  })
  @IsString()
  @IsOptional()
  phone?: string;
}

export class MarkMessagesAsReadDto {
  @ApiProperty({
    description: 'Conversation ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  conversation_id: string;
}