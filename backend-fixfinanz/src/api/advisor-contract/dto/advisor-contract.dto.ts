import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateAdvisorContractDto {
  @ApiProperty({ example: 'Contract body' })
  @IsString()
  @IsNotEmpty()
  body: string;
}

export class UpdateAdvisorContractDto extends CreateAdvisorContractDto {}
