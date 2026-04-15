import { ApiProperty } from '@nestjs/swagger';

export type LegalDocumentType =
  | 'terms_and_conditions'
  | 'privacy_policy'
  | 'data_processing_agreement';

export interface ILegalDocument {
  id: string;
  type: LegalDocumentType;
  version: string;
  content: string;
  is_active: boolean;
  published_at: string | null;
  created_at: string;
  pdf_cache?: string | null;
}

export interface IUserConsent {
  id: string;
  user_id: string;
  legal_document_id: string;
  document_type: LegalDocumentType;
  version: string;
  accepted_at: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export class LegalDocumentResponse implements ILegalDocument {
  @ApiProperty()
  id: string;

  @ApiProperty({
    enum: ['terms_and_conditions', 'privacy_policy', 'data_processing_agreement'],
  })
  type: LegalDocumentType;

  @ApiProperty()
  version: string;

  @ApiProperty()
  content: string;

  @ApiProperty()
  is_active: boolean;

  @ApiProperty({ nullable: true })
  published_at: string | null;

  @ApiProperty()
  created_at: string;

  @ApiProperty({ required: false, nullable: true })
  pdf_cache?: string | null;
}

export class UserConsentResponse implements IUserConsent {
  @ApiProperty()
  id: string;

  @ApiProperty()
  user_id: string;

  @ApiProperty()
  legal_document_id: string;

  @ApiProperty({
    enum: ['terms_and_conditions', 'privacy_policy', 'data_processing_agreement'],
  })
  document_type: LegalDocumentType;

  @ApiProperty()
  version: string;

  @ApiProperty()
  accepted_at: string;

  @ApiProperty({ nullable: true })
  ip_address: string | null;

  @ApiProperty({ nullable: true })
  user_agent: string | null;

  @ApiProperty()
  created_at: string;
}
