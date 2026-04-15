import { Module } from '@nestjs/common';
import { AdvisorContractController } from './advisor-contract.controller';
import { AdvisorContractService } from './advisor-contract.service';
import { SupabaseModule } from '@api/supabase/supabase.module';

@Module({
  imports: [SupabaseModule],
  controllers: [AdvisorContractController],
  providers: [AdvisorContractService],
  exports: [AdvisorContractService],
})
export class AdvisorContractModule {}
