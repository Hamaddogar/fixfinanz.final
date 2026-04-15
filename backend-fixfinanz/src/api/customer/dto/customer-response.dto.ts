import { ApiProperty } from '@nestjs/swagger';
import { EmploymentStatus, ProfessionalGroup } from '@api/types/user.types';
import {
  CustomerStatus,
  HousingSituation,
  InvitationStatus,
  MaritalStatus,
} from '@api/types/customer.types';

export class CustomerResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  user_id: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  consultant_id?: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  deal_id?: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  consultant_field_id?: string;

  @ApiProperty({ example: 'johndoe' })
  username: string;

  @ApiProperty({ example: 'https://example.com/avatar.jpg', required: false })
  avatar_url?: string;

  @ApiProperty({
    example: '1990-01-01',
    description: 'Date of birth in ISO format',
    required: false,
  })
  dob?: string;

  @ApiProperty({ example: 'Finance Corp', required: false })
  company_name?: string;

  @ApiProperty({
    enum: EmploymentStatus,
    example: EmploymentStatus.FULL_TIME,
    required: false,
  })
  employment_status?: EmploymentStatus;

  @ApiProperty({
    enum: ProfessionalGroup,
    example: ProfessionalGroup.EMPLOYEE_FULL_PART_TIME,
    required: false,
  })
  professional_group?: ProfessionalGroup;

  @ApiProperty({
    enum: MaritalStatus,
    example: MaritalStatus.SINGLE,
    required: false,
  })
  marital_status?: MaritalStatus;

  @ApiProperty({ example: 'Software Engineer', required: false })
  occupation?: string;

  @ApiProperty({ example: 'German', required: false })
  nationality?: string;

  @ApiProperty({ example: 'Finance Corp', required: false })
  employer?: string;

  @ApiProperty({ example: 5000, required: false })
  monthly_income?: number;

  @ApiProperty({ example: 3000, required: false })
  monthly_expenses?: number;

  @ApiProperty({
    enum: HousingSituation,
    example: HousingSituation.OWN,
    required: false,
  })
  housing_situation?: HousingSituation;

  @ApiProperty({ example: 'John Doe', required: false })
  signature?: string;

  @ApiProperty({ example: 'notes', required: false })
  news?: string;

  @ApiProperty({ example: false, required: false })
  manual?: boolean;

  @ApiProperty({
    enum: InvitationStatus,
    example: InvitationStatus.ACTIVE,
    required: false,
  })
  invitation_status?: InvitationStatus;

  @ApiProperty({ example: '2023-05-20T10:00:00.000Z', required: false })
  reminder_datetime?: string;

  @ApiProperty({ example: false, required: false })
  reminder_sent?: boolean;

  @ApiProperty({ example: false, required: false })
  transferred?: boolean;

  @ApiProperty({
    enum: CustomerStatus,
    example: CustomerStatus.TERMINIERT,
    required: false,
  })
  status?: CustomerStatus;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  created_at: string;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  updated_at: string;
}
