import { Module } from '@nestjs/common';
import { LeadActivityService } from './lead-activity.service';
import { LeadActivityController } from './lead-activity.controller';
import { SupabaseModule } from '@api/supabase/supabase.module';

@Module({
  imports: [SupabaseModule],
  controllers: [LeadActivityController],
  providers: [LeadActivityService],
  exports: [LeadActivityService],
})
export class LeadActivityModule {}
