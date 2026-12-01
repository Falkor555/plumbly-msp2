import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  lireDemandeDeReinitialisation,
  lireReinitialisation,
} from './authentification.validation.js';
import { LimiteDesDemandesDeReinitialisation } from './limite-des-demandes.js';
import { Public } from './public.decorator.js';
import { ReinitialisationService } from './reinitialisation.service.js';

/** Mot de passe oublié (US04 ; contrat d'API, 5.1 et 6.1). */
@ApiTags('Authentification')
@Controller('auth')
export class ReinitialisationController {
  constructor(
    private readonly service: ReinitialisationService,
    private readonly limite: LimiteDesDemandesDeReinitialisation,
  ) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Demander un lien de réinitialisation (US04)',
    description:
      'Même réponse 204 pour un compte actif, un compte désactivé ou un e-mail inconnu. Un compte ' +
      'actif reçoit par e-mail un lien valable 30 minutes, qui annule les précédents.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email'],
      properties: {
        email: { type: 'string', example: 'sophie.martin@plomberie-durand.fr' },
      },
    },
  })
  @ApiNoContentResponse({ description: 'Demande reçue, que l’e-mail ait un compte ou non' })
  @ApiBadRequestResponse({ description: 'E-mail absent ou mal formé ; champ inconnu' })
  @ApiTooManyRequestsResponse({
    description:
      'Plus de 3 demandes pour le même e-mail, ou plus de 20, depuis la même adresse IP en 15 minutes',
  })
  async demander(@Body() corps: unknown, @Req() requete: Request): Promise<void> {
    const email = lireDemandeDeReinitialisation(corps);
    this.limite.compter(requete.ip ?? 'inconnue', email);
    await this.service.demander(email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Choisir un nouveau mot de passe avec le lien reçu (US04)',
    description: 'Le jeton ne sert qu’une fois. Toutes les sessions du compte sont révoquées.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['jeton', 'nouveauMotDePasse'],
      properties: {
        jeton: { type: 'string', description: 'Jeton du lien reçu par e-mail' },
        nouveauMotDePasse: {
          type: 'string',
          description:
            '12 caractères minimum, avec majuscule, minuscule, chiffre et caractère spécial',
        },
      },
    },
  })
  @ApiNoContentResponse({ description: 'Mot de passe changé, sessions révoquées' })
  @ApiBadRequestResponse({
    description:
      'Jeton inconnu, expiré ou déjà utilisé (même message) ; mot de passe non conforme ; champ inconnu',
  })
  async reinitialiser(@Body() corps: unknown): Promise<void> {
    await this.service.reinitialiser(lireReinitialisation(corps));
  }
}
