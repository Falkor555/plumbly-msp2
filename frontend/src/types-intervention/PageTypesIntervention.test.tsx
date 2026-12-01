import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App';
import type { Profil } from '../api/auth.api';
import { effacerJetonAcces } from '../api/jetonAcces';
import type { TypeIntervention } from '../api/types';
import { enregistrerLesRequetes } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';

/* Types d'intervention et durées par défaut (US14, docs/api.md 6.4), dans l'application complète. */

const NADIA: Profil = {
  id: 1,
  email: 'admin@plumbly.test',
  nom: 'Hoarau',
  prenom: 'Nadia',
  role: 'ADMIN',
  mdpAChanger: false,
};
const SOPHIE: Profil = { ...NADIA, id: 3, prenom: 'Sophie', nom: 'Martin', role: 'GESTIONNAIRE' };

const TYPES: TypeIntervention[] = [
  { id: 2, libelle: 'Débouchage de canalisation', dureeDefautMin: 45 },
  { id: 1, libelle: 'Recherche de fuite', dureeDefautMin: 60 },
  { id: 3, libelle: 'Remplacement de chauffe-eau', dureeDefautMin: 180 },
];

function sessionDe(profil: Profil) {
  return [
    http.post(urlApi('/auth/refresh'), () =>
      HttpResponse.json({ accessToken: 'jeton', expiresIn: 900 }),
    ),
    http.get(urlApi('/users/me'), () => HttpResponse.json(profil)),
  ];
}

function servirLesTypes(liste: TypeIntervention[] = TYPES) {
  return enregistrerLesRequetes('get', '/intervention-types', () => HttpResponse.json(liste));
}

function refus(statut: number, message: string | string[]) {
  return () => HttpResponse.json({ statusCode: statut, message }, { status: statut });
}

async function ouvrir(profil: Profil = NADIA) {
  serveurApi.use(...sessionDe(profil));
  window.history.replaceState(null, '', '/types-intervention');
  render(<App />);
}

function formulaire(): HTMLElement {
  return screen.getByRole('region', { name: 'Formulaire du type' });
}

function champLibelle(): HTMLElement {
  return within(formulaire()).getByLabelText('Libellé (obligatoire)');
}

function champDuree(): HTMLElement {
  return within(formulaire()).getByLabelText('Durée par défaut, en minutes (obligatoire)');
}

async function saisir(champ: HTMLElement, valeur: string) {
  await userEvent.clear(champ);
  if (valeur !== '') await userEvent.type(champ, valeur);
}

function lignes(): string[] {
  return screen
    .getAllByRole('rowheader')
    .map((cellule) => (cellule.closest('tr')?.textContent ?? '').replace('Modifier', ''));
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
  effacerJetonAcces();
});

describe('types d’intervention (US14)', () => {
  it('US14 : liste les types avec leur durée par défaut lisible', async () => {
    servirLesTypes();
    await ouvrir();

    await screen.findByRole('table');

    expect(lignes()).toEqual([
      'Débouchage de canalisation45 min',
      'Recherche de fuite1 h',
      'Remplacement de chauffe-eau3 h',
    ]);
    expect(screen.getByText('3 types')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Types d’intervention' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('US14 : crée un type sans espaces autour du libellé, et l’insère à sa place alphabétique', async () => {
    servirLesTypes();
    const creations = enregistrerLesRequetes('post', '/intervention-types', () =>
      HttpResponse.json({ id: 7, libelle: 'Détartrage', dureeDefautMin: 90 }, { status: 201 }),
    );
    await ouvrir();
    await screen.findByRole('table');
    await saisir(champLibelle(), '  Détartrage ');
    await saisir(champDuree(), '90');

    expect(champDuree()).toHaveAccessibleDescription('De 15 à 720 minutes. Soit 1 h 30.');
    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le type' }));

    expect(await screen.findByText('Type « Détartrage » créé.')).toBeInTheDocument();
    expect(JSON.parse(creations[0].corps)).toEqual({ libelle: 'Détartrage', dureeDefautMin: 90 });
    expect(lignes()[1]).toBe('Détartrage1 h 30');
    expect(champLibelle()).toHaveValue('');
  });

  it('US14 : un libellé déjà pris (409) marque le champ et garde la saisie', async () => {
    servirLesTypes();
    enregistrerLesRequetes(
      'post',
      '/intervention-types',
      refus(409, 'Le type d’intervention « Recherche de fuite » existe déjà.'),
    );
    await ouvrir();
    await screen.findByRole('table');
    await saisir(champLibelle(), 'Recherche de fuite');
    await saisir(champDuree(), '60');

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le type' }));

    expect(await within(formulaire()).findByRole('alert')).toHaveTextContent(
      'Le type d’intervention « Recherche de fuite » existe déjà.',
    );
    expect(champLibelle()).toHaveAttribute('aria-invalid', 'true');
    expect(champLibelle()).toHaveAccessibleDescription('Ce libellé est déjà utilisé.');
    expect(champDuree()).toHaveValue('60');
  });

  it.each([
    ['', 'Saisissez la durée par défaut.'],
    ['10', 'Saisissez un nombre entier de minutes entre 15 et 720.'],
    ['721', 'Saisissez un nombre entier de minutes entre 15 et 720.'],
    ['1,5', 'Saisissez un nombre entier de minutes entre 15 et 720.'],
  ])('US14 : refuse la durée « %s » sans appeler l’API', async (duree, message) => {
    servirLesTypes();
    const creations = enregistrerLesRequetes('post', '/intervention-types', () =>
      HttpResponse.json({}),
    );
    await ouvrir();
    await screen.findByRole('table');
    await saisir(champDuree(), duree);

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le type' }));

    expect(champLibelle()).toHaveAccessibleDescription('Saisissez le libellé.');
    expect(champDuree()).toHaveAccessibleDescription(`De 15 à 720 minutes. ${message}`);
    expect(creations).toHaveLength(0);
  });

  it('US14 : accepte les bornes de 15 et 720 minutes', async () => {
    servirLesTypes();
    const creations = enregistrerLesRequetes('post', '/intervention-types', () =>
      HttpResponse.json({ id: 8, libelle: 'Contrôle', dureeDefautMin: 15 }, { status: 201 }),
    );
    await ouvrir();
    await screen.findByRole('table');
    await saisir(champLibelle(), 'Contrôle');
    await saisir(champDuree(), '15');
    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le type' }));
    await screen.findByText('Type « Contrôle » créé.');
    await saisir(champLibelle(), 'Chantier');
    await saisir(champDuree(), '720');

    expect(champDuree()).toHaveAccessibleDescription('De 15 à 720 minutes. Soit 12 h.');
    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le type' }));

    expect(creations.map(({ corps }) => JSON.parse(corps) as unknown)).toEqual([
      { libelle: 'Contrôle', dureeDefautMin: 15 },
      { libelle: 'Chantier', dureeDefautMin: 720 },
    ]);
  });

  it('US14 : modifie la durée d’un type en n’envoyant que ce champ', async () => {
    servirLesTypes();
    const modifications = enregistrerLesRequetes('patch', '/intervention-types/1', () =>
      HttpResponse.json({ id: 1, libelle: 'Recherche de fuite', dureeDefautMin: 75 }),
    );
    await ouvrir();
    await screen.findByRole('table');
    await userEvent.click(
      screen.getByRole('button', { name: 'Modifier le type Recherche de fuite' }),
    );
    expect(
      within(formulaire()).getByRole('heading', {
        name: 'Modifier « Recherche de fuite »',
      }),
    ).toBeInTheDocument();
    await waitFor(() => expect(champLibelle()).toHaveFocus());
    await saisir(champDuree(), '75');

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Type « Recherche de fuite » enregistré.')).toBeInTheDocument();
    expect(JSON.parse(modifications[0].corps)).toEqual({ dureeDefautMin: 75 });
    expect(lignes()[1]).toBe('Recherche de fuite1 h 15');
  });

  it('US14 : une modification sans changement n’appelle pas l’API', async () => {
    servirLesTypes();
    const modifications = enregistrerLesRequetes('patch', '/intervention-types/2', () =>
      HttpResponse.json({}),
    );
    await ouvrir();
    await screen.findByRole('table');
    await userEvent.click(
      screen.getByRole('button', { name: 'Modifier le type Débouchage de canalisation' }),
    );

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Enregistrer' }));

    expect(
      await screen.findByText('Type « Débouchage de canalisation » enregistré.'),
    ).toBeInTheDocument();
    expect(modifications).toHaveLength(0);
  });

  it('US14 : un gestionnaire voit « Accès refusé », sans lien ni lecture des types', async () => {
    const lectures = servirLesTypes();
    await ouvrir(SOPHIE);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Accès refusé : cette page est réservée aux administrateurs.',
    );
    expect(window.location.pathname).toBe('/types-intervention');
    expect(lectures).toHaveLength(0);
    expect(screen.queryByRole('link', { name: 'Types d’intervention' })).not.toBeInTheDocument();
  });

  it('US14 : une liste illisible affiche une erreur avec « Réessayer »', async () => {
    serveurApi.use(http.get(urlApi('/intervention-types'), () => HttpResponse.error()));
    await ouvrir();

    const alerte = await screen.findByRole('alert');
    expect(within(alerte).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});
