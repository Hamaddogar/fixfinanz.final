import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AdvisorContractResponse {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'body' })
  body: string;

  @ApiProperty({ example: '2024-03-28T06:16:37Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-28T06:35:33Z' })
  updated_at: Date;
}
