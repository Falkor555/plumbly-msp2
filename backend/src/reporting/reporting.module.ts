import { Module } from '@nestjs/common';
import { Horloge } from '../commun/horloge.js';
import { ReportingController } from './reporting.controller.js';
import { ReportingRepository } from './reporting.repository.js';
import { ReportingService } from './reporting.service.js';

@Module({
  controllers: [ReportingController],
  providers: [ReportingRepository, ReportingService, Horloge],
  exports: [ReportingService],
})
export class ReportingModule {}
