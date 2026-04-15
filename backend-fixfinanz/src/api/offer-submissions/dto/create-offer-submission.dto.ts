import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOfferSubmissionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  targetGroup: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  occupationalGroup: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  insuranceTopic: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  problemDescription: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  solutionDescription: string;
}
