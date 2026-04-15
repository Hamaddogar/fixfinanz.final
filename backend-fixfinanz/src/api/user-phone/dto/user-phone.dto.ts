import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsUUID,
} from 'class-validator';
import { PhoneType } from '../types/phone-type.enum';

export class UserPhoneDto {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    description: 'Phone number',
    example: '+4915123456789',
  })
  @IsPhoneNumber()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({
    description: 'Phone type',
    enum: PhoneType,
    example: PhoneType.PRIMARY,
  })
  @IsEnum(PhoneType)
  type: PhoneType;

  @ApiProperty({
    description: 'Is phone verified',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  verified?: boolean;

  @ApiProperty({
    description: 'Is phone deleted',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  isDeleted?: boolean;
}
