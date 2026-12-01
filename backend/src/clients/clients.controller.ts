import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  type StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiProduces,
} from '@nestjs/swagger';
import { Roles } from '../commun/autorisation/roles.decorator.js';
import { RolesGuard } from '../commun/autorisation/roles.guard.js';
import {
  type UtilisateurConnecte,
  UtilisateurCourant,
} from '../commun/autorisation/utilisateur-connecte.js';
import { versReponseCsv } from '../commun/csv/fichier-csv.js';
import { lireIdentifiant, type PageApi } from '../commun/validation.js';
import type { InterventionApi } from '../interventions/interventions.types.js';
import { ClientsService } from './clients.service.js';
import { ImportClientsService } from './import/import-clients.service.js';
import type { RapportImport, ReponseAnalyse } from './import/import-clients.types.js';
import { lireDemandeAnalyse, lireDemandeImport } from './import/import-clients.validation.js';
import type { AdresseApi, ClientApi } from './clients.types.js';
import {
  lireCriteresExportClients,
  lireFiltresClients,
  lireFiltresHistorique,
  lireModificationAdresse,
  lireModificationClient,
  lireNouveauClient,
  lireNouvelleAdresse,
} from './clients.validation.js';

/*
 * Corps décrits à la main pour Swagger (#91) : la validation est écrite en fonctions
 * (clients.validation.ts), sans classe DTO dont Swagger tirerait le schéma. Les longueurs sont
 * celles de la validation ; un champ « nullable » s'efface en envoyant null.
 */
const IDENTITE_CLIENT = {
  typeClient: { type: 'string', enum: ['PARTICULIER', 'PROFESSIONNEL'], example: 'PARTICULIER' },
  nomClient: { type: 'string', maxLength: 100, nullable: true, example: 'Payet' },
  prenomClient: { type: 'string', maxLength: 100, nullable: true, example: 'Hélène' },
  raisonSociale: { type: 'string', maxLength: 150, nullable: true, example: null },
  telephone: {
    type: 'string',
    description: '10 chiffres commençant par 0 ; espaces et points acceptés',
    example: '0692 12 34 56',
  },
  emailClient: {
    type: 'string',
    format: 'email',
    nullable: true,
    example: 'helene.payet@exemple.re',
  },
};

const ADRESSE = {
  rue: { type: 'string', maxLength: 255, example: '12 rue des Lilas' },
  complement: { type: 'string', maxLength: 255, nullable: true, example: 'Bâtiment B' },
  codePostal: { type: 'string', pattern: '^\\d{5}$', example: '97400' },
  ville: { type: 'string', maxLength: 100, example: 'Saint-Denis' },
  infosAcces: {
    type: 'string',
    maxLength: 500,
    nullable: true,
    example: 'Portail vert, code 1234',
  },
};

const FICHIER_CSV = {
  contenu: {
    type: 'string',
    description: 'Texte du fichier, lu par le navigateur (1 000 000 caractères au plus)',
    example:
      'nom;prenom;Tél.;adresse;CP;ville\r\nGrondin;Lucette;0692556677;5 rue des Goyaviers;97410;Saint-Pierre',
  },
  separateur: { type: 'string', enum: [';', ','], description: 'Détecté s’il est absent' },
  correspondance: {
    type: 'object',
    additionalProperties: { type: 'string', nullable: true },
    description: '{ "<en-tête du fichier>": "<champ client>" | null } ; null ignore la colonne',
    example: { 'Tél.': 'telephone' },
  },
};

/**
 * Routes des clients et de leurs adresses (contrat d'API, sections 5.5 et 6.5).
 * Couche HTTP seulement : validation des entrées, droits, codes de retour.
 */
@Controller('clients')
@UseGuards(RolesGuard)
@Roles('ADMIN', 'GESTIONNAIRE')
export class ClientsController {
  constructor(
    private readonly service: ClientsService,
    private readonly importClients: ImportClientsService,
  ) {}

  /** US08 */
  @Get()
  lister(@Query() requete: Record<string, unknown>): Promise<PageApi<ClientApi>> {
    return this.service.lister(lireFiltresClients(requete));
  }

  /** US06 */
  @Post()
  @ApiBody({
    description:
      'Nom (particulier) ou raison sociale (professionnel) selon typeClient ; une première ' +
      'adresse d’intervention obligatoire.',
    schema: {
      type: 'object',
      required: ['typeClient', 'telephone', 'adresse'],
      properties: {
        ...IDENTITE_CLIENT,
        adresse: {
          type: 'object',
          required: ['rue', 'codePostal', 'ville'],
          properties: ADRESSE,
        },
      },
    },
  })
  creer(@Body() corps: unknown): Promise<ClientApi> {
    return this.service.creer(lireNouveauClient(corps));
  }

  /**
   * US32. Déclarée avant GET :id : sinon « export » serait lu comme un identifiant (400).
   * no-store : le fichier contient des données personnelles, il ne reste dans aucun cache.
   */
  @Get('export')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Exporter en CSV la liste filtrée des clients (US32)',
    description:
      'Mêmes filtres et même tri que GET /clients, sans page ni limit. Une ligne par adresse ' +
      'non archivée ; UTF-8 avec BOM, « ; », CRLF, formules neutralisées (RG26) ; 5 000 lignes ' +
      'au plus. Journal EXPORT_CSV (RG25). Droits : ADMIN, GESTIONNAIRE.',
  })
  @ApiProduces('text/csv')
  async exporter(
    @Query() requete: Record<string, unknown>,
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
  ): Promise<StreamableFile> {
    const criteres = lireCriteresExportClients(requete);
    // Les clés ont été validées par lireCriteresExportClients : ce sont des noms connus.
    const fichier = await this.service.exporter(criteres, utilisateur, Object.keys(requete));
    return versReponseCsv(fichier);
  }

  /** US31 : aperçu, correspondance et doublons ; rien n'est enregistré ni journalisé. */
  @Post('import/analysis')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Analyser un fichier CSV de clients sans rien enregistrer (US31)',
    description:
      'Corps JSON { contenu, separateur?, correspondance? } : texte du fichier (1 000 000 ' +
      'caractères, 1 000 lignes de données au plus). Renvoie le séparateur, les en-têtes, la ' +
      'correspondance, les 10 premières lignes et le résultat de chaque ligne. Droits : ADMIN, ' +
      'GESTIONNAIRE.',
  })
  @ApiPayloadTooLargeResponse({ description: 'Corps de requête de plus de 1,5 Mo' })
  @ApiBody({
    schema: { type: 'object', required: ['contenu'], properties: FICHIER_CSV },
  })
  analyserImport(@Body() corps: unknown): Promise<ReponseAnalyse> {
    return this.importClients.analyser(lireDemandeAnalyse(corps));
  }

  /** US31 : refait l'analyse, enregistre dans une seule transaction (RG29), journalise. */
  @Post('import')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Importer les lignes valides d’un fichier CSV de clients (US31)',
    description:
      'Corps de l’analyse avec strategieDoublons (IGNORER ou METTRE_A_JOUR, obligatoire, RG28). ' +
      'Crée les lignes valides, ignore ou met à jour les doublons, sans jamais vider un champ ni ' +
      'toucher un client archivé ; renvoie le rapport. Journal CLIENTS_IMPORTES (RG25). Droits : ' +
      'ADMIN, GESTIONNAIRE.',
  })
  @ApiPayloadTooLargeResponse({ description: 'Corps de requête de plus de 1,5 Mo' })
  @ApiConflictResponse({ description: 'Un import est déjà en cours' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['contenu', 'strategieDoublons'],
      properties: {
        ...FICHIER_CSV,
        strategieDoublons: {
          type: 'string',
          enum: ['IGNORER', 'METTRE_A_JOUR'],
          example: 'IGNORER',
        },
      },
    },
  })
  importer(
    @Body() corps: unknown,
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
  ): Promise<RapportImport> {
    return this.importClients.importer(lireDemandeImport(corps), utilisateur);
  }

  @Get(':id')
  consulter(@Param('id') id: string): Promise<ClientApi> {
    return this.service.consulter(lireIdentifiant(id));
  }

  /** US10 */
  @Patch(':id')
  @ApiBody({
    description: 'Tous les champs sont facultatifs ; les adresses se modifient à part.',
    schema: { type: 'object', properties: IDENTITE_CLIENT },
  })
  modifier(@Param('id') id: string, @Body() corps: unknown): Promise<ClientApi> {
    return this.service.modifier(lireIdentifiant(id), lireModificationClient(corps));
  }

  /** US10 : renvoie le client archivé (200, aucune ressource n'est créée). */
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archiver(@Param('id') id: string): Promise<ClientApi> {
    return this.service.archiver(lireIdentifiant(id));
  }

  /** US09 */
  @Get(':id/interventions')
  historique(
    @Param('id') id: string,
    @Query() requete: Record<string, unknown>,
  ): Promise<PageApi<InterventionApi>> {
    return this.service.historique(lireIdentifiant(id), lireFiltresHistorique(requete));
  }

  /** US07 */
  @Post(':id/addresses')
  @ApiBody({
    schema: { type: 'object', required: ['rue', 'codePostal', 'ville'], properties: ADRESSE },
  })
  ajouterAdresse(@Param('id') id: string, @Body() corps: unknown): Promise<AdresseApi> {
    return this.service.ajouterAdresse(lireIdentifiant(id), lireNouvelleAdresse(corps));
  }

  /** US07 */
  @Patch(':id/addresses/:addressId')
  @ApiBody({
    description: 'Tous les champs sont facultatifs.',
    schema: { type: 'object', properties: ADRESSE },
  })
  modifierAdresse(
    @Param('id') id: string,
    @Param('addressId') idAdresse: string,
    @Body() corps: unknown,
  ): Promise<AdresseApi> {
    return this.service.modifierAdresse(
      lireIdentifiant(id),
      lireIdentifiant(idAdresse),
      lireModificationAdresse(corps),
    );
  }

  /** US07 et RG21 : renvoie l'adresse archivée (200). */
  @Post(':id/addresses/:addressId/archive')
  @HttpCode(HttpStatus.OK)
  archiverAdresse(
    @Param('id') id: string,
    @Param('addressId') idAdresse: string,
  ): Promise<AdresseApi> {
    return this.service.archiverAdresse(lireIdentifiant(id), lireIdentifiant(idAdresse));
  }
}
