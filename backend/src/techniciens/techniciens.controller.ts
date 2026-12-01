import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { Roles } from '../commun/autorisation/roles.decorator.js';
import { RolesGuard } from '../commun/autorisation/roles.guard.js';
import { lireIdentifiant, type PageApi } from '../commun/validation.js';
import type { IndisponibiliteApi } from '../tournees/tournees.types.js';
import { TechniciensService } from './techniciens.service.js';
import type { CompetenceApi, TechnicienApi } from './techniciens.types.js';
import {
  lireCompetencesDuTechnicien,
  lireFiltresTechniciens,
  lireModificationTechnicien,
  lireNouveauTechnicien,
  lireNouvelleIndisponibilite,
  lirePeriodeIndisponibilites,
} from './techniciens.validation.js';

/*
 * Corps décrits à la main pour Swagger (#91) : la validation est écrite en fonctions
 * (techniciens.validation.ts), sans classe DTO dont Swagger tirerait le schéma.
 */
const FICHE = {
  telephone: {
    type: 'string',
    description: '10 chiffres commençant par 0 ; espaces et points acceptés',
    example: '0692 00 00 05',
  },
  couleurPlanning: {
    type: 'string',
    pattern: '^#[0-9A-Fa-f]{6}$',
    description: 'Couleur au planning, #RRGGBB',
    example: '#0F766E',
  },
};

/**
 * Routes des techniciens et de leurs indisponibilités (contrat d'API, sections 5.6 et 6.6).
 * Couche HTTP seulement : validation des entrées, droits, codes de retour.
 */
@Controller('technicians')
@UseGuards(RolesGuard)
@Roles('ADMIN', 'GESTIONNAIRE')
export class TechniciensController {
  constructor(private readonly service: TechniciensService) {}

  /** US11 */
  @Get()
  lister(@Query() requete: Record<string, unknown>): Promise<PageApi<TechnicienApi>> {
    return this.service.lister(lireFiltresTechniciens(requete));
  }

  /** US11 */
  @Post()
  @ApiBody({
    description:
      'Fiche d’un compte TECHNICIEN actif qui n’en a pas encore. Le nom, le prénom et l’e-mail ' +
      'viennent du compte ; sans couleur, l’API en choisit une libre de sa palette.',
    schema: {
      type: 'object',
      required: ['utilisateurId', 'telephone'],
      properties: { utilisateurId: { type: 'integer', minimum: 1, example: 8 }, ...FICHE },
    },
  })
  creer(@Body() corps: unknown): Promise<TechnicienApi> {
    return this.service.creer(lireNouveauTechnicien(corps));
  }

  @Get(':id')
  consulter(@Param('id') id: string): Promise<TechnicienApi> {
    return this.service.consulter(lireIdentifiant(id));
  }

  /** US11 */
  @Patch(':id')
  @ApiBody({
    description:
      'Seuls le téléphone et la couleur se modifient ici : nom, prénom et e-mail se modifient ' +
      'dans le compte (PATCH /users/:id), et sont refusés en 400.',
    schema: { type: 'object', properties: FICHE },
  })
  modifier(@Param('id') id: string, @Body() corps: unknown): Promise<TechnicienApi> {
    return this.service.modifier(lireIdentifiant(id), lireModificationTechnicien(corps));
  }

  /** US13 : la liste envoyée remplace toutes les compétences du technicien. */
  @Put(':id/competences')
  @ApiBody({
    description:
      'Liste complète des compétences du technicien (identifiants de GET /competences) ; ' +
      'une liste vide les retire toutes. Refusée en 400 pour un technicien archivé.',
    schema: {
      type: 'object',
      required: ['competenceIds'],
      properties: {
        competenceIds: {
          type: 'array',
          maxItems: 20,
          items: { type: 'integer', minimum: 1 },
          example: [1, 3],
        },
      },
    },
  })
  modifierCompetences(@Param('id') id: string, @Body() corps: unknown): Promise<TechnicienApi> {
    return this.service.modifierCompetences(
      lireIdentifiant(id),
      lireCompetencesDuTechnicien(corps),
    );
  }

  /** US11 : renvoie le technicien archivé (200, aucune ressource n'est créée). */
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archiver(@Param('id') id: string): Promise<TechnicienApi> {
    return this.service.archiver(lireIdentifiant(id));
  }

  /** US12 : liste triée par date de début, non paginée. */
  @Get(':id/unavailabilities')
  listerIndisponibilites(
    @Param('id') id: string,
    @Query() requete: Record<string, unknown>,
  ): Promise<IndisponibiliteApi[]> {
    return this.service.listerIndisponibilites(
      lireIdentifiant(id),
      lirePeriodeIndisponibilites(requete),
    );
  }

  /** US12 et RG10 */
  @Post(':id/unavailabilities')
  @ApiBody({
    description: 'La fin suit strictement le début ; dates-heures ISO 8601 avec fuseau.',
    schema: {
      type: 'object',
      required: ['debut', 'fin'],
      properties: {
        debut: { type: 'string', format: 'date-time', example: '2026-12-08T07:00:00+04:00' },
        fin: { type: 'string', format: 'date-time', example: '2026-12-08T19:00:00+04:00' },
        motif: { type: 'string', maxLength: 255, nullable: true, example: 'Formation' },
      },
    },
  })
  ajouterIndisponibilite(
    @Param('id') id: string,
    @Body() corps: unknown,
  ): Promise<IndisponibiliteApi> {
    return this.service.ajouterIndisponibilite(
      lireIdentifiant(id),
      lireNouvelleIndisponibilite(corps),
    );
  }

  /** US12 */
  @Delete(':id/unavailabilities/:unavailabilityId')
  @HttpCode(HttpStatus.NO_CONTENT)
  supprimerIndisponibilite(
    @Param('id') id: string,
    @Param('unavailabilityId') idIndisponibilite: string,
  ): Promise<void> {
    return this.service.supprimerIndisponibilite(
      lireIdentifiant(id),
      lireIdentifiant(idIndisponibilite),
    );
  }
}

/** US13 : liste de référence des compétences, pour la fiche technicien et le planning. */
@Controller('competences')
@UseGuards(RolesGuard)
@Roles('ADMIN', 'GESTIONNAIRE')
export class CompetencesController {
  constructor(private readonly service: TechniciensService) {}

  @Get()
  lister(): Promise<CompetenceApi[]> {
    return this.service.listerCompetences();
  }
}
