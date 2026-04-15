import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { EmailType } from '../types/email-type.enum';

export class UserEmailDto {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    description: 'Email address',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Email type',
    enum: EmailType,
    example: EmailType.PRIMARY,
  })
  @IsEnum(EmailType)
  type: EmailType;

  @ApiProperty({
    description: 'Is email verified',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  verified?: boolean;

  @ApiProperty({
    description: 'Is email deleted',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  isDeleted?: boolean;
}
