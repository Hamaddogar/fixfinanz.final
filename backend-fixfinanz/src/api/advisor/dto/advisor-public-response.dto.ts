import { ApiProperty } from '@nestjs/swagger';

/**
 * ✅ Public Advisor Response DTO
 * -----------------------------------------------------------
 * Used for public booking pages - excludes sensitive data:
 * - Email addresses of advisors
 * - Phone numbers
 * - Customer IDs from appointments
 * - Appointment titles/descriptions (can be confidential)
 * - Google Calendar event details
 * - Attendee information
 *
 * ONLY shows:
 * - Basic profile info (name, avatar, about)
 * - Service offerings and pricing
 * - Ratings and reviews
 * - Available dates (not specific times that are booked)
 * - Generic time slots (no event details)
 */

export class PublicBookedTimeSlotDto {
  @ApiProperty({ example: '10:00' })
  start_time: string;

  @ApiProperty({ example: '11:00' })
  end_time: string;

  @ApiProperty({
    example: 'booked',
    description: 'Generic status - no appointment details exposed',
  })
  status: string;
}

export class PublicWeeklyScheduleDto {
  @ApiProperty({ example: 'Monday' })
  weekday: string;

  @ApiProperty({ example: '09:00' })
  start: string;

  @ApiProperty({ example: '17:00' })
  end: string;

  @ApiProperty({
    example: true,
    description: 'Shows if any time slots are available (has appointments)',
  })
  is_available: boolean;

  @ApiProperty({
    type: [PublicBookedTimeSlotDto],
    description: 'List of booked time slots (no appointment or customer details)',
  })
  booked_slots: PublicBookedTimeSlotDto[];
}

export class AdvisorPublicResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'John' })
  first_name: string;

  @ApiProperty({ example: 'Doe' })
  last_name: string;

  @ApiProperty({ example: 'https://example.com/avatar.jpg', required: false })
  avatar_url?: string;

  @ApiProperty({
    example:
      'Experienced financial advisor with over 10 years in the industry.',
    required: false,
  })
  about: string;

  @ApiProperty({
    example: 'Financial Planning and Investment Advice',
    required: false,
  })
  service_title: string;

  @ApiProperty({
    example:
      'Comprehensive financial planning and investment advice for individuals and businesses.',
    required: false,
  })
  service_details: string;

  @ApiProperty({ example: 100.0, required: false })
  service_price: number;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174002',
    required: false,
  })
  company_id: string;

  @ApiProperty({ example: 4.5 })
  average_rating: number;

  @ApiProperty({ example: 25 })
  total_reviews: number;

  @ApiProperty({ example: 'Financial Planning' })
  category_name: string;

  @ApiProperty({
    example: 'https://example.com/category-image.jpg',
    required: false,
  })
  category_image: string;

  @ApiProperty({
    type: [String],
    example: ['2025-09-25', '2025-09-26', '2025-09-27'],
    description:
      'Array of dates that have available time slots (for booking)',
  })
  available_dates: string[];

  @ApiProperty({
    type: [PublicWeeklyScheduleDto],
    description: 'Weekly schedule - only shows booked slots, no appointment details',
  })
  weekly_schedule: PublicWeeklyScheduleDto[];
}
