import { Module } from '@nestjs/common';
import { InsurancePolicyTemplatesController } from './insurance-policy-templates.controller';
import { InsurancePolicyTemplatesService } from './insurance-policy-templates.service';

@Module({
  controllers: [InsurancePolicyTemplatesController],
  providers: [InsurancePolicyTemplatesService],
  exports: [InsurancePolicyTemplatesService],
})
export class InsurancePolicyTemplatesModule {}
