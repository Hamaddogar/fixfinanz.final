import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateOfferSubmissionDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  targetGroup?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  occupationalGroup?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  insuranceTopic?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  problemDescription?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  solutionDescription?: string;
}
