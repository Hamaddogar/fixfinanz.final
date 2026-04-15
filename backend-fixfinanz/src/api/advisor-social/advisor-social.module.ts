import { Module } from '@nestjs/common';
import { AdvisorSocialService } from './advisor-social.service';
import { AdvisorSocialController } from './advisor-social.controller';

@Module({
  controllers: [AdvisorSocialController],
  providers: [AdvisorSocialService],
  exports: [AdvisorSocialService],
})
export class AdvisorSocialModule {}
