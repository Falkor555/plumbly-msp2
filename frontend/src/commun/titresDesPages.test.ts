import { describe, expect, it } from 'vitest';
import { titreDeLaPage } from './titresDesPages';

describe('titre de l’onglet (RGAA 8.6)', () => {
  it.each([
    ['/', 'Accueil – Plumbly'],
    ['/connexion', 'Connexion – Plumbly'],
    ['/mot-de-passe', 'Mot de passe provisoire – Plumbly'],
    ['/mot-de-passe-oublie', 'Mot de passe oublié – Plumbly'],
    ['/reinitialiser-mot-de-passe', 'Nouveau mot de passe – Plumbly'],
    ['/tableau-de-bord', 'Tableau de bord – Plumbly'],
    ['/planning', 'Planning – Plumbly'],
    ['/interventions', 'Interventions – Plumbly'],
    ['/interventions/nouvelle', 'Nouvelle intervention – Plumbly'],
    ['/interventions/42', 'Fiche intervention – Plumbly'],
    ['/clients', 'Clients – Plumbly'],
    ['/clients/12', 'Fiche client – Plumbly'],
    ['/techniciens', 'Techniciens – Plumbly'],
    ['/techniciens/3', 'Fiche technicien – Plumbly'],
    ['/ma-tournee', 'Ma tournée – Plumbly'],
    ['/mon-compte', 'Mon compte – Plumbly'],
    ['/comptes', 'Comptes – Plumbly'],
    ['/types-intervention', 'Types d’intervention – Plumbly'],
  ])('RGAA 8.6 : %s a pour titre « %s »', (chemin, titre) => {
    expect(titreDeLaPage(chemin)).toBe(titre);
  });

  it('RGAA 8.6 : une barre oblique finale ne change pas le titre', () => {
    expect(titreDeLaPage('/planning/')).toBe('Planning – Plumbly');
  });

  it('RGAA 8.6 : un chemin inconnu garde le nom de l’application, sans titre trompeur', () => {
    expect(titreDeLaPage('/inconnu')).toBe('Plumbly');
    expect(titreDeLaPage('/clients/12/autre')).toBe('Plumbly');
  });
});
