import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { Horloge } from '../commun/horloge.js';
import { EmailsModule } from '../emails/emails.module.js';
import { AuthentificationController } from './authentification.controller.js';
import { AuthentificationGuard } from './authentification.guard.js';
import { AuthentificationRepository } from './authentification.repository.js';
import { AuthentificationService } from './authentification.service.js';
import { DUREE_JETON_ACCES_SECONDES, lireSecretJwt } from './jetons.js';
import { LimiteDesDemandesDeReinitialisation } from './limite-des-demandes.js';
import { LimiteDesEchecsDeConnexion } from './limite-des-echecs.js';
import { ReinitialisationController } from './reinitialisation.controller.js';
import { ReinitialisationRepository } from './reinitialisation.repository.js';
import { ReinitialisationService } from './reinitialisation.service.js';

const QUINZE_MINUTES_MS = 15 * 60 * 1000;

@Module({
  imports: [
    EmailsModule,
    // registerAsync : le secret est lu au démarrage, après le chargement de .env par main.ts.
    // Lu à l'import du fichier, il serait encore vide hors Docker.
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: lireSecretJwt(),
        signOptions: { algorithm: 'HS256', expiresIn: DUREE_JETON_ACCES_SECONDES },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // Réglages par défaut du limiteur de débit, dont seul l'assistant se sert (LimiteDesAnalyses,
    // qui fixe sa propre limite et son message). La connexion ne compte que ses échecs, avec
    // LimiteDesEchecsDeConnexion (#83) : un limiteur de requêtes comptait aussi les réussites.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: QUINZE_MINUTES_MS, limit: 5 }],
      errorMessage: 'Trop de tentatives de connexion : réessayer dans 15 minutes.',
    }),
  ],
  controllers: [AuthentificationController, ReinitialisationController],
  providers: [
    AuthentificationRepository,
    AuthentificationService,
    LimiteDesEchecsDeConnexion,
    ReinitialisationRepository,
    ReinitialisationService,
    LimiteDesDemandesDeReinitialisation,
    Horloge,
    AuthentificationGuard,
    // useExisting plutôt que useClass : les tests peuvent remplacer AuthentificationGuard.
    { provide: APP_GUARD, useExisting: AuthentificationGuard },
  ],
})
export class AuthentificationModule {}
