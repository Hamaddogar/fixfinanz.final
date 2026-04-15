import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class UpdateSupportWelcomeMessageDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  message: string;
}
