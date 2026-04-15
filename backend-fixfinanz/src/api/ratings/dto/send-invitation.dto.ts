import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsUUID } from 'class-validator';

export class SendReviewInvitationDto {
  @ApiProperty({
    description: 'ID of the advisor sending the invitation',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  advisor_id: string;

  @ApiProperty({
    description: 'ID of the customer receiving the invitation',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  customer_id: string;
}

