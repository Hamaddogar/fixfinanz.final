import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, IsNotEmpty, IsOptional, IsIn } from 'class-validator';

export class CreateLeadActivityDto {
  @ApiProperty({
    description: 'User/Lead ID',
    example: 'b97a40f0-2a38-4fda-9801-028637cf516e',
  })
  @IsUUID()
  @IsNotEmpty()
  user_id: string;

  @ApiProperty({
    description: 'Type of activity',
    example: 'Telefonisch',
    enum: ['Telefonisch', 'Email', 'Meeting', 'Other'],
  })
  @IsString()
  @IsNotEmpty()
  activity_type: string;

  @ApiProperty({
    description: 'Whether the lead was reached',
    example: 'Yes',
    enum: ['Yes', 'No'],
  })
  @IsIn(['Yes', 'No'])
  @IsNotEmpty()
  reached: string;

  @ApiProperty({
    description: 'Date of activity (YYYY-MM-DD)',
    example: '2025-11-03',
  })
  @IsString()
  @IsNotEmpty()
  date: string;

  @ApiProperty({
    description: 'Time of activity (HH:MM)',
    example: '16:48',
  })
  @IsString()
  @IsNotEmpty()
  time: string;

  @ApiProperty({
    description: 'Phone number used',
    example: '234-456-7890',
    required: false,
  })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({
    description: 'Detailed description of the activity',
    example: 'Discussed product features and pricing',
  })
  @IsString()
  @IsNotEmpty()
  description: string;
}
