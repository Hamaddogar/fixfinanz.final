import { ApiProperty } from '@nestjs/swagger';
import { RatingResponseDto } from './rating-response.dto';

export class AdvisorRatingsOverviewDto {
  @ApiProperty({ description: 'Average rating of the advisor', example: 4.5 })
  average_rating: number;

  @ApiProperty({ description: 'Total number of reviews', example: 20 })
  total_reviews: number;

  @ApiProperty({
    description: 'List of reviews for the advisor',
    type: [RatingResponseDto],
  })
  reviews: RatingResponseDto[];
}
