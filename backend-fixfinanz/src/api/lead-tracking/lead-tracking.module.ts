import { Module } from '@nestjs/common';
import { LeadTrackingService } from './lead-tracking.service';
import { LeadTrackingController } from './lead-tracking.controller';
import { SupabaseModule } from '@api/supabase/supabase.module';

@Module({
  imports: [SupabaseModule],
  controllers: [LeadTrackingController],
  providers: [LeadTrackingService],
  exports: [LeadTrackingService],
})
export class LeadTrackingModule {}
