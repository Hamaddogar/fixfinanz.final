import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString, ArrayNotEmpty } from 'class-validator';

export class RecordUserConsentsDto {
  @ApiProperty({
    description: 'List of legal document types the user is accepting',
    isArray: true,
    example: ['terms_and_conditions', 'privacy_policy'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  types!: string[];
}
