import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../commun/autorisation/roles.decorator.js';
import { RolesGuard } from '../commun/autorisation/roles.guard.js';
import {
  type UtilisateurConnecte,
  UtilisateurCourant,
} from '../commun/autorisation/utilisateur-connecte.js';
import { AssistantService } from './assistant.service.js';
import type { ReponseAnalyseApi } from './assistant.types.js';
import { lireDemandeAAnalyser } from './assistant.validation.js';
import { ANALYSES_PAR_MINUTE, LimiteDesAnalyses, UNE_MINUTE_MS } from './limite-des-analyses.js';
import { LONGUEUR_TEXTE_MAX } from './regles-assistant.js';

/** Assistant de saisie d'une intervention (US30, ADR 0012, contrat d'API 6.15). */
@ApiTags('Assistant de saisie')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Non connecté' })
@ApiForbiddenResponse({ description: 'Technicien' })
@Controller('assistant')
@UseGuards(RolesGuard)
export class AssistantController {
  constructor(private readonly service: AssistantService) {}

  @Post('analyse-demande')
  @Roles('ADMIN', 'GESTIONNAIRE')
  // Après RolesGuard (celui du contrôleur passe en premier) : un 401 ou un 403 n'est pas compté.
  @UseGuards(LimiteDesAnalyses)
  @Throttle({ default: { limit: ANALYSES_PAR_MINUTE, ttl: UNE_MINUTE_MS } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Proposer le type, l’urgence, la durée et la description d’une demande (US30)',
    description:
      'Ne crée rien : la gestionnaire relit la suggestion, puis crée l’intervention par ' +
      'POST /interventions. Sans suggestion, répond 200 avec suggestion: null et un motif ' +
      '(IA_DESACTIVEE, INSUFFISANT, INDISPONIBLE). Droits : ADMIN, GEST. ' +
      `${ANALYSES_PAR_MINUTE} analyses par minute et par utilisateur, puis 429.`,
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['texte'],
      properties: {
        texte: {
          type: 'string',
          maxLength: LONGUEUR_TEXTE_MAX,
          example: 'Fuite sous l’évier de la cuisine depuis ce matin, l’eau coule en continu.',
        },
        clientId: { type: 'integer', minimum: 1, example: 12 },
      },
    },
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        suggestion: {
          typeInterventionId: 3,
          urgence: 'URGENTE',
          dureeEstimeeMin: 60,
          description: 'Fuite continue sous l’évier de la cuisine depuis ce matin.',
        },
        motif: null,
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Texte absent, vide ou trop long ; champ inconnu' })
  @ApiNotFoundResponse({ description: 'Client introuvable' })
  @ApiTooManyRequestsResponse({ description: 'Plus de 10 analyses en une minute' })
  analyserDemande(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Body() corps: unknown,
  ): Promise<ReponseAnalyseApi> {
    return this.service.analyserDemande(lireDemandeAAnalyser(corps), utilisateur);
  }
}
