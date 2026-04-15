import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

/**
 * DTO for accepting the advisor contract.
 *
 * The frontend sends the fully rendered contract HTML (with advisor data
 * already merged) so we can persist the exact document that was accepted.
 */
export class AcceptAdvisorContractDto {
  @ApiProperty({
    description: 'Fully rendered advisor contract HTML with advisor data',
    example: '<h1>Vertrag</h1><p>Customer: John Doe</p>',
  })
  @IsString()
  html: string;

  @ApiPropertyOptional({
    description:
      'Client-side acceptance timestamp (ISO string). Server will still use its own timestamp as source of truth.',
    example: '2025-11-15T13:36:28.123Z',
  })
  @IsString()
  @IsOptional()
  acceptedAt?: string;
}
