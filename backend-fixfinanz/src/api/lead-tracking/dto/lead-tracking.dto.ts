import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUUID } from 'class-validator';
import { LeadActivity } from '../types/lead-activity.enum';

export class LeadTrackingDto {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  userId: string;

  @ApiProperty({
    description: 'Lead activity type',
    enum: LeadActivity,
    example: LeadActivity.USER_VISITED,
  })
  @IsEnum(LeadActivity)
  activity: LeadActivity;
}
