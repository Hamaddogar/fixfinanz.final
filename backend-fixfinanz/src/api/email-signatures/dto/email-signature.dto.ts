import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsUUID, IsOptional } from 'class-validator';

export class CreateEmailSignatureDto {
  @ApiProperty({
    description: 'Title of the signature',
    example: 'Professional Signature',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description:
      'HTML content of the signature. Only basic HTML tags are allowed.',
    example: '<p>Best regards,<br><strong>John Doe</strong></p>',
  })
  @IsString()
  @IsNotEmpty()
  signature: string;
}

export class UpdateEmailSignatureDto {
  @ApiProperty({
    description: 'Title of the signature',
    example: 'Professional Signature',
    required: false,
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({
    description:
      'HTML content of the signature. Only basic HTML tags are allowed.',
    example: '<p>Best regards,<br><strong>John Doe</strong></p>',
    required: false,
  })
  @IsString()
  @IsOptional()
  signature?: string;
}
