import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DonneesPersonnellesClient, TypePropose } from './assistant.types.js';

/** Lectures de l'assistant de saisie : seul fichier du module qui parle à PostgreSQL. */
@Injectable()
export class AssistantRepository {
  constructor(private readonly prisma: PrismaService) {}

  listerTypes(): Promise<TypePropose[]> {
    return this.prisma.typeIntervention.findMany({
      select: { id: true, libelle: true, dureeDefautMin: true },
      orderBy: [{ libelle: 'asc' }, { id: 'asc' }],
    });
  }

  /**
   * Valeurs à retirer du texte ; null si le client n'existe pas. Archivé ou non, et adresses
   * archivées comprises : la demande peut citer une ancienne adresse du client.
   */
  async lireDonneesPersonnelles(idClient: number): Promise<DonneesPersonnellesClient | null> {
    const client = await this.prisma.client.findUnique({
      where: { id: idClient },
      select: {
        nomClient: true,
        prenomClient: true,
        raisonSociale: true,
        telephone: true,
        emailClient: true,
        adresses: {
          select: { rue: true, complement: true, codePostal: true, ville: true, infosAcces: true },
        },
      },
    });
    if (client === null) {
      return null;
    }
    return {
      noms: renseignees([client.nomClient, client.prenomClient, client.raisonSociale]),
      telephones: [client.telephone],
      emails: renseignees([client.emailClient]),
      adresses: client.adresses.flatMap((adresse) =>
        renseignees([
          adresse.rue,
          adresse.complement,
          adresse.codePostal,
          adresse.ville,
          adresse.infosAcces,
        ]),
      ),
    };
  }
}

function renseignees(valeurs: (string | null)[]): string[] {
  return valeurs.filter((valeur): valeur is string => valeur !== null && valeur.trim() !== '');
}
