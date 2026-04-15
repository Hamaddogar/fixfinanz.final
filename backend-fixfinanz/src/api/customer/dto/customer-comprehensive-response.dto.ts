import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerComprehensiveResponseDto {
  // ==================== CORE IDS ====================
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  user_id: string;

  // ==================== USER TABLE FIELDS ====================
  @ApiPropertyOptional({ example: 'John' })
  first_name?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  last_name?: string;

  @ApiPropertyOptional({ example: 'john.doe@example.com' })
  lead_email?: string;

  @ApiPropertyOptional({ example: '+49123456789' })
  lead_phone?: string;

  @ApiPropertyOptional({ example: 'https://www.example.com' })
  website?: string;

  // ==================== CUSTOMER TABLE FIELDS ====================
  @ApiPropertyOptional({ example: 'Acme Corporation' })
  company_name?: string;

  @ApiPropertyOptional({ example: 'Premium Insurance Deal' })
  deal_name?: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  consultant_id?: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  deal_id?: string;

  // ==================== STAGE INFORMATION ====================
  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  stage_id?: string;

  @ApiPropertyOptional({ example: 'Initial Contact' })
  stage_name?: string;

  // ==================== TIMESTAMPS ====================
  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  created_at: string;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  updated_at: string;

  @ApiPropertyOptional({
    description: 'Pipeline ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  pipeline_id?: string;

  @ApiPropertyOptional({
    description: 'Pipeline name',
    example: 'Sales Pipeline',
  })
  pipeline_name?: string;
}
