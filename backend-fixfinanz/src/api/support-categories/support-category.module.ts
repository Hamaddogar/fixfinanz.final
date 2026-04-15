import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupportCategoryController } from './support-category.controller';
import { SupportCategoryService } from './support-category.service';

@Module({
  imports: [ConfigModule],
  controllers: [SupportCategoryController],
  providers: [SupportCategoryService],
  exports: [SupportCategoryService],
})
export class SupportCategoryModule {}
