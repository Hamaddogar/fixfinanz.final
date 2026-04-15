import { createClient } from '@supabase/supabase-js';
import { ConfigService } from '@nestjs/config';

export const createSupabaseClient = (configService: ConfigService) => {
  return createClient(
    configService.getOrThrow('SUPABASE_URL'),
    configService.getOrThrow('SUPABASE_KEY'),
    {
      auth: {
        persistSession: false,
      },
    },
  );
};
