import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum } from 'class-validator';

export enum RatingSortOptions {
  NEWEST = 'newest',
  OLDEST = 'oldest',
  HIGHEST = 'highest',
  LOWEST = 'lowest',
}

export class GetAdvisorRatingsDto {
  @ApiPropertyOptional({
    description: 'Sort order for ratings',
    enum: RatingSortOptions,
    example: 'newest',
  })
  @IsOptional()
  @IsEnum(RatingSortOptions)
  sort?: RatingSortOptions = RatingSortOptions.NEWEST;
}
