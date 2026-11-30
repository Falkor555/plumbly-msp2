import { Injectable } from '@nestjs/common';
import { GuideRepository } from './guide.repository.js';
import type { EtatGuideApi } from './guide.types.js';

/**
 * Guide de première connexion (US34, ADR 0015). Le front connaît la version courante du guide et
 * décide de le lancer (RG36) ; l'API ne retient que la dernière version vue (RG37).
 */
@Injectable()
export class GuideService {
  constructor(private readonly depot: GuideRepository) {}

  async consulter(idUtilisateur: number): Promise<EtatGuideApi> {
    return { versionVue: await this.depot.lireVersionVue(idUtilisateur) };
  }

  enregistrer(idUtilisateur: number, version: number): Promise<void> {
    return this.depot.enregistrerVersionVue(idUtilisateur, version);
  }
}
