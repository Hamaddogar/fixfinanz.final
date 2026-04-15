// src/modules/funnel/funnel.module.ts
import { Module } from '@nestjs/common';
import { FunnelController } from './funnel.controller';
import { FunnelService } from './funnel.service';

@Module({
  controllers: [FunnelController],
  providers: [FunnelService],
  exports: [FunnelService],
})
export class FunnelModule {}

// Don't forget to add this to your main app.module.ts:
/*
import { FunnelModule } from './modules/funnel/funnel.module';

@Module({
  imports: [
    // ... other modules
    FunnelModule,
  ],
  // ...
})
export class AppModule {}
*/
