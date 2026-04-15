import { ApiProperty } from '@nestjs/swagger';
import { LegalDocumentType } from '@api/types/legal-document.types';

export class CreateLegalDocumentDto {
  @ApiProperty({
    enum: ['terms_and_conditions', 'privacy_policy', 'data_processing_agreement'],
  })
  type: LegalDocumentType;

  @ApiProperty({ description: 'HTML content of the legal document version' })
  content: string;
}
