BEGIN;

-- 1) Enum type for legal document types
CREATE TYPE legal_document_type AS ENUM (
  'terms_and_conditions',
  'privacy_policy',
  'data_processing_agreement'
);

-- 2) Table: legal_documents
CREATE TABLE legal_documents (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type             legal_document_type NOT NULL,
  version          TEXT NOT NULL,    -- e.g. '1.0', '1.1'
  content          TEXT NOT NULL,    -- HTML or Markdown
  is_active        BOOLEAN NOT NULL DEFAULT FALSE,
  published_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure you never have two identical (type, version)
ALTER TABLE legal_documents
  ADD CONSTRAINT legal_documents_type_version_uniq
  UNIQUE (type, version);

-- Ensure only ONE active version per type
CREATE UNIQUE INDEX legal_documents_one_active_per_type_idx
  ON legal_documents (type)
  WHERE is_active = TRUE;

-- 3) Table: user_consents
CREATE TABLE user_consents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL,
  legal_document_id  UUID NOT NULL REFERENCES legal_documents(id) ON DELETE RESTRICT,
  document_type      legal_document_type NOT NULL,  -- denormalized from legal_documents.type
  version            TEXT NOT NULL,                 -- denormalized from legal_documents.version
  accepted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_address         TEXT,
  user_agent         TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT user_consents_user_doc_version_uniq
    UNIQUE (user_id, legal_document_id)
);

COMMIT;
