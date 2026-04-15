// src/customers/dto/update-additional-data.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class UpdateAdditionalDataDto {
  @ApiProperty({
    description: 'Additional JSON data for the customer',
    example: {
      'wie_viele_mitarbeiter_beschäftigt_dein_unternehmen?': 'über_25',
      created_time: '2025-04-03T13:45:45+0000',
      branche: 'technology',
      umsatz: '1-5_millionen',
    },
  })
  @IsObject()
  additional_data: Record<string, any>;
}

export class GetCustomersWithAdditionalDataDto {
  @ApiProperty({
    description: 'Consultant ID to filter customers',
    required: true,
  })
  @IsString()
  consultant_id: string;

  @ApiProperty({
    description: 'Stage ID to filter customers by stage',
    required: false,
  })
  @IsOptional()
  @IsString()
  stage_id?: string;

  @ApiProperty({
    description: 'Array of additional data field names to filter by',
    required: false,
    type: [String],
    example: ['wie_viele_mitarbeiter_beschäftigt_dein_unternehmen?', 'branche'],
  })
  @IsOptional()
  additional_data_fields?: string[];
}
