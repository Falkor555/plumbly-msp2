import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { Roles } from '../commun/autorisation/roles.decorator.js';
import { RolesGuard } from '../commun/autorisation/roles.guard.js';
import { AuthentificationService } from './authentification.service.js';
import type {
  ReponseConnexion,
  ReponseRafraichissement,
  Session,
} from './authentification.types.js';
import { lireConnexion } from './authentification.validation.js';
import { DUREE_JETON_RAFRAICHISSEMENT_MS } from './jetons.js';
import { LimiteDesEchecsDeConnexion } from './limite-des-echecs.js';
import { Public } from './public.decorator.js';

const COOKIE_RAFRAICHISSEMENT = 'refresh_token';

/**
 * httpOnly : illisible par le JavaScript de la page (vol par XSS impossible).
 * secure : HTTPS seulement (les navigateurs acceptent aussi http://localhost).
 * sameSite strict : jamais envoyé depuis un autre site (protection CSRF).
 * path : envoyé aux seules routes d'authentification, pas à chaque requête.
 */
const OPTIONS_COOKIE: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api/v1/auth',
};

/**
 * Routes d'authentification (contrat d'API, sections 5.1 et 6.1).
 * Couche HTTP seulement : lecture du corps et du cookie, codes de retour.
 */
@ApiTags('Authentification')
@Controller('auth')
export class AuthentificationController {
  constructor(
    private readonly service: AuthentificationService,
    private readonly limite: LimiteDesEchecsDeConnexion,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  // Seuls les échecs comptent (#83) : 5 par e-mail et par adresse IP, 20 par adresse IP, en
  // 15 minutes, puis 429. Un 400 (corps mal formé) n'est pas compté : rien n'a été essayé.
  @ApiOperation({
    summary: 'Se connecter (US01)',
    description:
      'Renvoie le jeton d’accès et pose le cookie de rafraîchissement. Même erreur 401 pour un ' +
      'e-mail inconnu, un mot de passe faux ou un compte désactivé. 429 après 5 échecs pour le ' +
      'même e-mail, ou 20 échecs depuis la même adresse IP, en 15 minutes ; une connexion ' +
      'réussie efface les échecs de son e-mail.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'motDePasse'],
      properties: {
        email: { type: 'string', example: 'sophie.martin@plomberie-durand.fr' },
        motDePasse: { type: 'string', example: 'Plombier#2026!' },
      },
    },
  })
  async connecter(
    @Body() corps: unknown,
    @Req() requete: Request,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<ReponseConnexion> {
    const identifiants = lireConnexion(corps);
    const adresse = requete.ip ?? 'inconnue';
    this.limite.verifier(adresse, identifiants.email);
    let session: Session<ReponseConnexion>;
    try {
      session = await this.service.connecter(identifiants);
    } catch (erreur) {
      if (erreur instanceof UnauthorizedException) {
        this.limite.noterEchec(adresse, identifiants.email);
      }
      throw erreur;
    }
    this.limite.noterReussite(adresse, identifiants.email);
    poserCookie(reponse, session.jetonRafraichissement);
    return session.reponse;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Renouveler le jeton d’accès',
    description: 'Lit le cookie de rafraîchissement, le remplace par un nouveau (rotation).',
  })
  async rafraichir(
    @Req() requete: Request,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<ReponseRafraichissement> {
    const session = await this.service.rafraichir(lireCookie(requete));
    poserCookie(reponse, session.jetonRafraichissement);
    return session.reponse;
  }

  @Post('logout')
  // Même règle que toutes les routes connectées (test TS-01) : RolesGuard et rôles déclarés.
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'GESTIONNAIRE', 'TECHNICIEN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Se déconnecter (US02)',
    description: 'Révoque la session et vide le cookie.',
  })
  async deconnecter(
    @Req() requete: Request,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<void> {
    await this.service.deconnecter(lireCookie(requete));
    reponse.clearCookie(COOKIE_RAFRAICHISSEMENT, OPTIONS_COOKIE);
  }
}

function lireCookie(requete: Request): string | undefined {
  const cookies = requete.cookies as Record<string, unknown> | undefined;
  const valeur = cookies?.[COOKIE_RAFRAICHISSEMENT];
  return typeof valeur === 'string' ? valeur : undefined;
}

function poserCookie(reponse: Response, jeton: string): void {
  reponse.cookie(COOKIE_RAFRAICHISSEMENT, jeton, {
    ...OPTIONS_COOKIE,
    maxAge: DUREE_JETON_RAFRAICHISSEMENT_MS,
  });
}
