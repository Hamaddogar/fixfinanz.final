import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ContactDto {
  @ApiProperty({
    description: 'Email address of the contact',
    example: 'john@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ description: 'First name of the contact', example: 'John' })
  @IsString()
  @IsNotEmpty()
  firstname: string;

  @ApiProperty({ description: 'Last name of the contact', example: 'Doe' })
  @IsString()
  @IsNotEmpty()
  lastname: string;

  @ApiProperty({
    description: 'Phone number of the contact',
    example: '+491234567890',
  })
  @IsString()
  @IsNotEmpty()
  phone: string;
}

export class AppointmentDto {
  @ApiProperty({ description: 'Contact ID', example: '123456789' })
  @IsString()
  @IsNotEmpty()
  contactId: string;

  @ApiProperty({ description: 'Owner ID', example: '11398437' })
  @IsString()
  @IsNotEmpty()
  ownerId: string;

  @ApiProperty({
    description: 'Start time in milliseconds',
    example: 1625097600000,
  })
  @IsNotEmpty()
  startTime: number;

  @ApiProperty({
    description: 'End time in milliseconds',
    example: 1625101200000,
  })
  @IsNotEmpty()
  endTime: number;

  @ApiProperty({
    description: 'Title of the appointment',
    example: 'Initial Consultation',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'Body text of the appointment',
    example: 'Discuss financial planning options',
  })
  @IsString()
  @IsNotEmpty()
  body: string;
}

export class DateRangeDto {
  @ApiProperty({
    description: 'Start date (format: DD.MM.YYYY)',
    example: '01.01.2023',
  })
  @IsString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({
    description: 'End date (format: DD.MM.YYYY)',
    example: '31.01.2023',
  })
  @IsString()
  @IsNotEmpty()
  endDate: string;
}

export class SyncContactsDto {
  @ApiProperty({ description: 'Start days ago', example: 0 })
  @IsNotEmpty()
  start: number;

  @ApiProperty({ description: 'End days ago', example: 30 })
  @IsNotEmpty()
  end: number;
}
