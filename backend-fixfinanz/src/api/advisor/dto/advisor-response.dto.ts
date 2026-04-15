// Updated DTOs to match the new backend response

import { ApiProperty } from '@nestjs/swagger';
/**
 * ✅ AdvisorDTO – Updated
 * -----------------------------------------------------------
 * CHANGES:
 * 1️⃣ Added extra attributes so the frontend can fetch and
 *    display a *complete* advisor profile in a single call.
 *
 * NEW FIELDS:
 * -----------------------------------------------------------
 * - appointments: Appointment[]
 *      → All appointments for this advisor
 *      → Each item: {
 *           id: string;
 *           date: string;        // e.g. "2025-09-29"
 *           start_time: string;  // e.g. "10:00"
 *           end_time: string;    // e.g. "10:30"
 *           status: string;      // booked | cancelled | etc.
 *        }
 *
 * - weekly_schedule: WeeklySchedule[]
 *      → Advisor’s weekly availability
 *      → Each item: {
 *           weekday: string;     // e.g. "Monday"
 *           start: string;       // e.g. "09:00"
 *           end: string;         // e.g. "17:00"
 *           is_available: boolean;
 *           booked_slots: {
 *               start_time: string;
 *               end_time: string;
 *               status: string;
 *               appointment_id: string;
 *           }[];
 *        }
 *
 * PURPOSE:
 * -----------------------------------------------------------
 * - Allows the frontend to display:
 *      • Complete weekly schedule
 *      • Booked slots per day
 *      • List of all appointments for that advisor
 * - Avoids multiple round-trip API calls.
 *
 * NOTE:
 * -----------------------------------------------------------
 * - Keep naming consistent with API response to ensure the
 *   React components (calendar & time slots) work as expected.
 */

export class BookedSlotDto {
  @ApiProperty({ example: '10:00:00' })
  start_time: string;

  @ApiProperty({ example: '11:00:00' })
  end_time: string;

  @ApiProperty({ example: 'confirmed' })
  status: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  appointment_id: string;
}

export class WeeklyScheduleDto {
  @ApiProperty({ example: 'Monday' })
  weekday: string;

  @ApiProperty({ example: '09:00' })
  start: string;

  @ApiProperty({ example: '17:00' })
  end: string;

  @ApiProperty({
    example: true,
    description: 'Only true if there are appointments for this day',
  })
  is_available: boolean;

  @ApiProperty({
    type: [BookedSlotDto],
    description: 'List of booked time slots for this day',
  })
  booked_slots: BookedSlotDto[];
}

export class AppointmentDataDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '2025-09-25' })
  date: string;

  @ApiProperty({ example: '13:00:00' })
  start_time: string;

  @ApiProperty({ example: '14:00:00' })
  end_time: string;

  @ApiProperty({ example: 'pending' })
  status: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174001' })
  customer_id: string;

  @ApiProperty({ example: 'Financial Consultation', required: false })
  title?: string;

  @ApiProperty({ example: 'Investment planning discussion', required: false })
  description?: string;

  @ApiProperty({ example: 'consultation', required: false })
  type?: string;
}

// Updated main response DTO
export class AdvisorResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  user_id: string;

  @ApiProperty({ example: 'John' })
  first_name: string;

  @ApiProperty({ example: 'Doe' })
  last_name: string;

  @ApiProperty({ example: 'john@example.com' })
  email: string;

  @ApiProperty({ example: '+1234567890' })
  phone: string;

  @ApiProperty({ example: 'https://example.com/avatar.jpg', required: false })
  avatar_url?: string;

  @ApiProperty({ example: true })
  broker: boolean;

  @ApiProperty({
    example:
      'Experienced financial advisor with over 10 years in the industry.',
    required: false,
  })
  about: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174001',
    required: false,
  })
  service_category_id: string;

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

  @ApiProperty({ example: true })
  is_visible: boolean;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174002',
    required: false,
  })
  company_id: string;

  @ApiProperty({ example: false })
  freelancer: boolean;

  @ApiProperty({ example: '1980-01-01', required: false })
  date_of_birth: string;

  @ApiProperty({ example: true })
  advisor_contract_accepted: boolean;

  @ApiProperty({ example: false })
  welcome_modal: boolean;

  @ApiProperty({ example: true })
  terms_and_conditions: boolean;

  @ApiProperty({ example: 10 })
  commission_level_settler: number;

  @ApiProperty({ example: 5 })
  commission_level_closer: number;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  created_at: string;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  updated_at: string;

  // SCHEDULE AND APPOINTMENT FIELDS
  @ApiProperty({
    type: [WeeklyScheduleDto],
    description: 'Weekly schedule based only on actual appointments',
  })
  weekly_schedule: WeeklyScheduleDto[];

  @ApiProperty({
    type: [AppointmentDataDto],
    description: 'All appointments for this advisor',
  })
  appointments: AppointmentDataDto[];

  @ApiProperty({
    type: [String],
    example: ['2025-09-25', '2025-09-26', '2025-09-27'],
    description:
      'Array of dates that have appointments (available for booking)',
  })
  available_dates: string[];

  // RATING AND CATEGORY FIELDS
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
}
