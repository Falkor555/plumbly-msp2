import { Injectable, NotFoundException } from '@nestjs/common';
import type { UtilisateurConnecte } from '../commun/autorisation/utilisateur-connecte.js';
import { JournalDesActions } from '../journal/journal-des-actions.js';
import { AnalyseurDeDemande } from './analyseur-de-demande.js';
import { AssistantRepository } from './assistant.repository.js';
import type {
  DemandeAAnalyser,
  DonneesPersonnellesClient,
  MotifSansSuggestion,
  ReponseAnalyseApi,
  SuggestionApi,
} from './assistant.types.js';
import { minimiser } from './minimisation.js';
import { estTropVague, validerProposition } from './regles-assistant.js';

/**
 * Assistant de saisie d'une intervention (US30, ADR 0012). Il ne fait que proposer : aucune
 * écriture en base, l'intervention est créée par POST /interventions sur le clic de la
 * gestionnaire. Sans suggestion, la réponse reste un succès avec son motif (ADR 0012, point 6).
 */
@Injectable()
export class AssistantService {
  constructor(
    private readonly depot: AssistantRepository,
    private readonly analyseur: AnalyseurDeDemande,
    private readonly journal: JournalDesActions,
  ) {}

  async analyserDemande(
    demande: DemandeAAnalyser,
    auteur: UtilisateurConnecte,
  ): Promise<ReponseAnalyseApi> {
    const reponse = await this.repondre(demande);
    await this.journal.enregistrer({
      type: 'SUGGESTION_IA',
      auteur: { id: auteur.id, role: auteur.role },
      resultat: reponse.motif ?? 'SUGGESTION',
    });
    return reponse;
  }

  private async repondre(demande: DemandeAAnalyser): Promise<ReponseAnalyseApi> {
    // IA désactivée : réponse immédiate, sans lire le client ni les types.
    if (!this.analyseur.actif) {
      return sansSuggestion('IA_DESACTIVEE');
    }
    if (estTropVague(demande.texte)) {
      return sansSuggestion('INSUFFISANT');
    }
    const client =
      demande.clientId === undefined ? undefined : await this.lireClientOuEchouer(demande.clientId);
    const types = await this.depot.listerTypes();
    if (types.length === 0) {
      return sansSuggestion('INDISPONIBLE');
    }
    const resultat = await this.analyseur.analyser({
      texte: minimiser(demande.texte, client),
      types,
    });
    if (resultat.statut !== 'PROPOSITION') {
      return sansSuggestion(resultat.statut);
    }
    const suggestion = validerProposition(
      resultat.proposition,
      new Set(types.map((type) => type.id)),
    );
    return suggestion === null ? sansSuggestion('INDISPONIBLE') : avecSuggestion(suggestion);
  }

  private async lireClientOuEchouer(idClient: number): Promise<DonneesPersonnellesClient> {
    const client = await this.depot.lireDonneesPersonnelles(idClient);
    if (client === null) {
      throw new NotFoundException('Client introuvable.');
    }
    return client;
  }
}

function sansSuggestion(motif: MotifSansSuggestion): ReponseAnalyseApi {
  return { suggestion: null, motif };
}

function avecSuggestion(suggestion: SuggestionApi): ReponseAnalyseApi {
  return { suggestion, motif: null };
}
