import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class GeneratePdfContractDto {
  @ApiProperty({
    description: 'Customer ID or User ID to generate contract for',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  customerId: string;

  @ApiPropertyOptional({
    description: 'Optional advisor/consultant ID to include in contract',
    example: '456e7890-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsOptional()
  advisorId?: string;
}
