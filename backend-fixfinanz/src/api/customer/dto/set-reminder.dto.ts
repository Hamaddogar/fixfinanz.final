import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class SetReminderDto {
  @ApiProperty({ example: 1, description: 'Duration value' })
  @IsInt()
  @Min(1)
  @IsNotEmpty()
  duration: number;

  @ApiProperty({
    example: 'hours',
    description: 'Duration type (minutes or hours)',
  })
  @IsString()
  @IsIn(['minutes', 'hours'])
  @IsNotEmpty()
  duration_type: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'User ID',
  })
  @IsString()
  @IsNotEmpty()
  user_id: string;
}
