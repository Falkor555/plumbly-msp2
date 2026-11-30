import { Body, Controller, Get, HttpCode, HttpStatus, Put, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../commun/autorisation/roles.decorator.js';
import { RolesGuard } from '../commun/autorisation/roles.guard.js';
import {
  type UtilisateurConnecte,
  UtilisateurCourant,
} from '../commun/autorisation/utilisateur-connecte.js';
import { GuideService } from './guide.service.js';
import type { EtatGuideApi } from './guide.types.js';
import { lireVersionVue } from './guide.validation.js';

/**
 * Routes du guide de première connexion (contrat d'API, sections 5.9 et 6.14). L'utilisateur est
 * celui du jeton, jamais un identifiant de l'URL : chacun ne lit et n'écrit que sa propre ligne.
 */
@ApiTags('Guide de première connexion')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Non connecté' })
@Controller('onboarding')
@UseGuards(RolesGuard)
export class GuideController {
  constructor(private readonly service: GuideService) {}

  @Get()
  @Roles('ADMIN', 'GESTIONNAIRE', 'TECHNICIEN')
  @ApiOperation({
    summary: 'Consulter la version du guide déjà vue (US34, RG36)',
    description: 'null tant que l’utilisateur n’a ni terminé ni passé le guide. Droits : connecté.',
  })
  @ApiResponse({ status: 200, schema: { example: { versionVue: 1 } } })
  consulter(@UtilisateurCourant() utilisateur: UtilisateurConnecte): Promise<EtatGuideApi> {
    return this.service.consulter(utilisateur.id);
  }

  @Put()
  @Roles('ADMIN', 'GESTIONNAIRE', 'TECHNICIEN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Enregistrer la version du guide terminée ou passée (US34, RG37)',
    description:
      'La version enregistrée ne diminue jamais : une version plus petite répond 204 sans rien ' +
      'changer. Droits : connecté.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['version'],
      properties: { version: { type: 'integer', minimum: 1, maximum: 1000, example: 1 } },
    },
  })
  @ApiResponse({ status: 204, description: 'Version enregistrée' })
  @ApiBadRequestResponse({ description: 'Version absente ou invalide, champ inconnu' })
  async enregistrer(
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
    @Body() corps: unknown,
  ): Promise<void> {
    await this.service.enregistrer(utilisateur.id, lireVersionVue(corps));
  }
}
