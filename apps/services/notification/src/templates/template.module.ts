import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TemplateService } from './template.service';

/**
 * Template module providing Handlebars template rendering
 * AC3: Email Template with Handlebars
 */
@Module({
  imports: [ConfigModule],
  providers: [TemplateService],
  exports: [TemplateService],
})
export class TemplateModule {}
