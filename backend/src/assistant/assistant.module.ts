import { Module } from '@nestjs/common';
import { AnalyseurDeDemande } from './analyseur-de-demande.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantRepository } from './assistant.repository.js';
import { AssistantService } from './assistant.service.js';
import { choisirAnalyseur } from './choisir-analyseur.js';

@Module({
  controllers: [AssistantController],
  providers: [
    AssistantRepository,
    AssistantService,
    // Choisi au démarrage, après le chargement de .env par main.ts (IA_ACTIVEE).
    { provide: AnalyseurDeDemande, useFactory: () => choisirAnalyseur() },
  ],
})
export class AssistantModule {}
