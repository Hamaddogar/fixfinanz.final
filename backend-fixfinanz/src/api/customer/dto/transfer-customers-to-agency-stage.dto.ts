import { IsArray, IsString, IsUUID, ArrayNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TransferCustomersToAgencyStageDto {
  @ApiProperty({
    description: 'Array of customer IDs to be transferred',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '456e7890-e89b-12d3-a456-426614174001',
    ],
    type: [String],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @IsUUID('4', { each: true })
  customer_ids: string[];

  @ApiProperty({
    description: 'ID of the target agency pipeline',
    example: '789e0123-e89b-12d3-a456-426614174002',
  })
  @IsString()
  @IsUUID('4')
  agency_pipeline_id: string;

  @ApiProperty({
    description: 'ID of the target stage within the agency pipeline',
    example: '012e3456-e89b-12d3-a456-426614174003',
  })
  @IsString()
  @IsUUID('4')
  target_stage_id: string;
}

export class TransferCustomersResponseDto {
  @ApiProperty({
    description: 'Number of customers successfully transferred',
    example: 5,
  })
  transferred_count: number;

  @ApiProperty({
    description: 'Array of successfully transferred customer IDs',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '456e7890-e89b-12d3-a456-426614174001',
    ],
  })
  transferred_customers: string[];

  @ApiProperty({
    description: 'Array of customer IDs that failed to transfer',
    example: [],
  })
  failed_transfers: string[];

  @ApiProperty({
    description: 'Success message',
    example: 'Successfully transferred 5 customers to agency stage',
  })
  message: string;
}
