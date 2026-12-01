import { applyDecorators, Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../commun/autorisation/roles.decorator.js';
import { RolesGuard } from '../commun/autorisation/roles.guard.js';
import { ReportingService } from './reporting.service.js';
import type { ActiviteApi, AlertesApi, TempsDeTraitementApi } from './reporting.types.js';
import { JOURS_DE_REPORTING_MAXIMUM, lirePeriodeDuTableauDeBord } from './reporting.validation.js';

/** Paramètres du et au, communs aux deux routes qui portent sur une période. */
function ApiPeriode() {
  return applyDecorators(
    ApiQuery({
      name: 'du',
      required: false,
      description:
        'Premier jour (AAAA-MM-JJ, La Réunion), avec « au » ; par défaut, le mois en cours',
      example: '2026-11-01',
    }),
    ApiQuery({
      name: 'au',
      required: false,
      description: `Dernier jour (AAAA-MM-JJ), ${JOURS_DE_REPORTING_MAXIMUM} jours au plus`,
      example: '2026-11-30',
    }),
    ApiBadRequestResponse({
      description: 'Date invalide, une seule borne, au antérieur à du, période trop longue',
    }),
  );
}

/**
 * Routes du tableau de bord (contrat d'API, sections 5.8 et 6.8). Les deux premières exposent les
 * requêtes SQL écrites à la main (card #21) ; la troisième relit les interventions à traiter.
 * Lecture seule : aucune entrée dans le journal des actions.
 */
@ApiTags('Tableau de bord')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Non connecté' })
@ApiForbiddenResponse({ description: 'Rôle non autorisé' })
@Controller('dashboard')
@UseGuards(RolesGuard)
export class ReportingController {
  constructor(private readonly service: ReportingService) {}

  @Get('activity')
  @Roles('ADMIN', 'GESTIONNAIRE')
  @ApiOperation({
    summary: 'Interventions par technicien et par statut sur une période (US26)',
    description:
      'La période porte sur la date de la tournée. Tous les techniciens non archivés figurent, ' +
      'même sans tournée. Les interventions à planifier (reçues sur la période) et annulées ' +
      '(sur la période) n’ont pas de technicien : elles sont comptées à part, dans horsTournee. ' +
      'Droits : ADMIN, GESTIONNAIRE.',
  })
  @ApiPeriode()
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        du: '2026-11-01',
        au: '2026-11-30',
        techniciens: [
          {
            idTechnicien: 2,
            nom: 'Benali',
            prenom: 'Karim',
            total: 46,
            planifiees: 6,
            enCours: 1,
            terminees: 39,
          },
        ],
        horsTournee: { aPlanifier: 4, annulees: 2 },
      },
    },
  })
  consulterActivite(@Query() requete: Record<string, unknown>): Promise<ActiviteApi> {
    return this.service.consulterActivite(
      lirePeriodeDuTableauDeBord(requete, this.service.moisEnCours()),
    );
  }

  @Get('processing-time')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Délai moyen de traitement par type d’intervention (US27)',
    description:
      'Interventions terminées sur la période (date de fin, à La Réunion). delaiMoyenHeures : de ' +
      'la demande à la fin, en heures à une décimale. dureeMoyenneMin : temps passé sur place, ' +
      'comparé à la durée estimée. Droits : ADMIN.',
  })
  @ApiPeriode()
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        du: '2026-11-01',
        au: '2026-11-30',
        parType: [
          {
            typeIntervention: 'Fuite',
            nombreInterventions: 21,
            delaiMoyenHeures: 26.5,
            dureeMoyenneMin: 52,
            dureeEstimeeMoyenneMin: 60,
          },
        ],
        ensemble: {
          nombreInterventions: 39,
          delaiMoyenHeures: 31.2,
          dureeMoyenneMin: 71,
          dureeEstimeeMoyenneMin: 75,
        },
      },
    },
  })
  consulterTempsDeTraitement(
    @Query() requete: Record<string, unknown>,
  ): Promise<TempsDeTraitementApi> {
    return this.service.consulterTempsDeTraitement(
      lirePeriodeDuTableauDeBord(requete, this.service.moisEnCours()),
    );
  }

  @Get('alerts')
  @Roles('ADMIN', 'GESTIONNAIRE')
  @ApiOperation({
    summary: 'Interventions à traiter en priorité (US28, RG19, RG20)',
    description:
      'urgencesNonPlanifiees : urgentes à planifier depuis plus de 4 h (RG19). enAttente : à ' +
      'planifier depuis plus de 48 h. enRetard : planifiées non démarrées 15 minutes après leur ' +
      'début prévu (RG20). 50 interventions au plus par liste, les plus anciennes d’abord. ' +
      'Droits : ADMIN, GESTIONNAIRE.',
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: { urgencesNonPlanifiees: ['… objets Intervention …'], enAttente: [], enRetard: [] },
    },
  })
  consulterAlertes(): Promise<AlertesApi> {
    return this.service.consulterAlertes();
  }
}
