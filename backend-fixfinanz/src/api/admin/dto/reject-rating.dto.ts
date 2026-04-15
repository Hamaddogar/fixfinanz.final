import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class RejectRatingDto {
  @ApiProperty({
    description: 'Reason for rejecting the rating (optional)',
    example: 'Inappropriate content',
    required: false,
  })
  @IsString()
  @IsOptional()
  reason?: string;
}

