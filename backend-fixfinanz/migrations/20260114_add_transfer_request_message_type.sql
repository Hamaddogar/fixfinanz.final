BEGIN;

-- Extend message_type constraint on messages to support transfer_request
ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS messages_message_type_check;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_message_type_check
  CHECK (
    message_type IN (
      'text',
      'image',
      'file',
      'audio',
      'video',
      'system',
      'transfer_request'
    )
  );

COMMIT;
