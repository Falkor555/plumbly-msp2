import { Module } from '@nestjs/common';
import { Horloge } from '../commun/horloge.js';
import { CompetencesController, TechniciensController } from './techniciens.controller.js';
import { TechniciensRepository } from './techniciens.repository.js';
import { TechniciensService } from './techniciens.service.js';

@Module({
  controllers: [TechniciensController, CompetencesController],
  providers: [TechniciensRepository, TechniciensService, Horloge],
})
export class TechniciensModule {}
