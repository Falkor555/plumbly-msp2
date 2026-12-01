import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App';
import type { Profil } from '../api/auth.api';
import { effacerJetonAcces } from '../api/jetonAcces';
import type { CompteUtilisateur } from '../api/utilisateurs.api';
import { fabriquerCompte } from '../simulation/fabriques';
import { enregistrerLesRequetes } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';

/* US03 : gestion des comptes par l'administrateur (page /comptes, dans l'application complète). */

const NADIA: Profil = {
  id: 1,
  email: 'admin@plumbly.test',
  nom: 'Hoarau',
  prenom: 'Nadia',
  role: 'ADMIN',
  mdpAChanger: false,
};
const SOPHIE: Profil = {
  ...NADIA,
  id: 3,
  email: 'gestion@plumbly.test',
  nom: 'Martin',
  prenom: 'Sophie',
  role: 'GESTIONNAIRE',
};

function comptes(): CompteUtilisateur[] {
  return [
    fabriquerCompte({ id: 1, nom: 'Hoarau', prenom: 'Nadia', email: NADIA.email, role: 'ADMIN' }),
    fabriquerCompte({
      id: 4,
      nom: 'Lebon',
      prenom: 'Julien',
      email: 'julien.b@plumbly.test',
      actif: false,
    }),
    fabriquerCompte({
      id: 3,
      nom: 'Martin',
      prenom: 'Sophie',
      email: SOPHIE.email,
      role: 'GESTIONNAIRE',
    }),
    fabriquerCompte({ id: 2, nom: 'Técher', prenom: 'Marc', email: 'marc.l@plumbly.test' }),
  ];
}

function sessionDe(profil: Profil) {
  return [
    http.post(urlApi('/auth/refresh'), () =>
      HttpResponse.json({ accessToken: 'jeton', expiresIn: 900 }),
    ),
    http.get(urlApi('/users/me'), () => HttpResponse.json(profil)),
  ];
}

function servirLesComptes(liste: CompteUtilisateur[] = comptes()) {
  return enregistrerLesRequetes('get', '/users', () =>
    HttpResponse.json({
      data: liste,
      meta: { page: 1, limit: 100, total: liste.length, totalPages: 1 },
    }),
  );
}

function refus(statut: number, message: string) {
  return () => HttpResponse.json({ statusCode: statut, message }, { status: statut });
}

async function ouvrirComptes(profil: Profil = NADIA) {
  serveurApi.use(...sessionDe(profil));
  window.history.replaceState(null, '', '/comptes');
  render(<App />);
}

async function attendreLaListe(): Promise<HTMLElement> {
  return screen.findByRole('table');
}

function ligne(nom: string): HTMLElement {
  return screen.getByRole('rowheader', { name: new RegExp(nom) }).closest('tr') as HTMLElement;
}

function formulaire(): HTMLElement {
  return screen.getByRole('region', { name: 'Formulaire du compte' });
}

async function remplir(champs: { prenom?: string; nom?: string; email?: string; role?: string }) {
  const zone = formulaire();
  for (const [libelle, valeur] of [
    ['Prénom (obligatoire)', champs.prenom],
    ['Nom (obligatoire)', champs.nom],
    ['Adresse e-mail (obligatoire)', champs.email],
  ] as const) {
    if (valeur === undefined) continue;
    const champ = within(zone).getByLabelText(libelle);
    await userEvent.clear(champ);
    await userEvent.type(champ, valeur);
  }
  if (champs.role) {
    await userEvent.selectOptions(within(zone).getByLabelText('Rôle (obligatoire)'), champs.role);
  }
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
  effacerJetonAcces();
});

describe('gestion des comptes (US03)', () => {
  it('US03 : liste les comptes avec rôle et état, et les actions selon l’état', async () => {
    const lectures = servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    expect(screen.getByText('4 comptes · 3 actifs · 1 désactivé')).toBeInTheDocument();
    expect(lectures[0].url.searchParams.get('tri')).toBe('nom');
    const marc = ligne('Marc Técher');
    expect(within(marc).getByText('Technicien')).toBeInTheDocument();
    expect(within(marc).getByText('Actif')).toBeInTheDocument();
    expect(
      within(marc).getByRole('button', { name: 'Désactiver le compte de Marc Técher' }),
    ).toBeInTheDocument();
    const julien = ligne('Julien Lebon');
    expect(within(julien).getByText('Désactivé')).toBeInTheDocument();
    expect(
      within(julien).getByRole('button', { name: 'Activer le compte de Julien Lebon' }),
    ).toBeInTheDocument();
    expect(within(julien).queryByRole('button', { name: /Désactiver/ })).not.toBeInTheDocument();
  });

  it('US03 : n’offre pas de « Désactiver » sur le compte de l’administrateur connecté', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    const nadia = ligne('Nadia Hoarau');
    expect(within(nadia).getByText('Votre compte')).toBeInTheDocument();
    expect(within(nadia).queryByRole('button', { name: /Désactiver/ })).not.toBeInTheDocument();
    expect(
      within(nadia).getByRole('button', { name: 'Modifier le compte de Nadia Hoarau' }),
    ).toBeInTheDocument();
  });

  it('US03 : crée un compte et affiche une seule fois le mot de passe provisoire', async () => {
    servirLesComptes();
    const creations = enregistrerLesRequetes('post', '/users', () =>
      HttpResponse.json(
        {
          utilisateur: fabriquerCompte({
            id: 9,
            nom: 'Morel',
            prenom: 'Lucas',
            email: 'lucas.morel@plumbly.test',
            mdpAChanger: true,
          }),
          motDePasseProvisoire: 'Kp7!xz2Lm#9qRt',
        },
        { status: 201 },
      ),
    );
    await ouvrirComptes();
    await attendreLaListe();
    await remplir({
      prenom: ' Lucas ',
      nom: 'Morel',
      email: 'Lucas.Morel@plumbly.test',
      role: 'TECHNICIEN',
    });

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le compte' }));

    expect(await screen.findByText('Kp7!xz2Lm#9qRt')).toBeInTheDocument();
    expect(JSON.parse(creations[0].corps)).toEqual({
      prenom: 'Lucas',
      nom: 'Morel',
      email: 'lucas.morel@plumbly.test',
      role: 'TECHNICIEN',
    });
    expect(ligne('Lucas Morel')).toBeInTheDocument();
    expect(screen.getByText('5 comptes · 4 actifs · 1 désactivé')).toBeInTheDocument();
    expect(within(formulaire()).getByLabelText('Prénom (obligatoire)')).toHaveValue('');

    await userEvent.click(screen.getByRole('button', { name: 'J’ai transmis le mot de passe' }));

    expect(screen.queryByText('Kp7!xz2Lm#9qRt')).not.toBeInTheDocument();
  });

  it('US03 : copie le mot de passe provisoire dans le presse-papiers (#82)', async () => {
    // setup() avant l'affichage : user-event installe alors son presse-papiers simulé.
    const utilisateur = userEvent.setup();
    servirLesComptes();
    enregistrerLesRequetes('post', '/users', () =>
      HttpResponse.json(
        {
          utilisateur: fabriquerCompte({ id: 9, nom: 'Morel', prenom: 'Lucas', mdpAChanger: true }),
          motDePasseProvisoire: 'Kp7!xz2Lm#9qRt',
        },
        { status: 201 },
      ),
    );
    await ouvrirComptes();
    await attendreLaListe();
    await remplir({
      prenom: 'Lucas',
      nom: 'Morel',
      email: 'lucas@plumbly.test',
      role: 'TECHNICIEN',
    });
    await utilisateur.click(within(formulaire()).getByRole('button', { name: 'Créer le compte' }));

    await utilisateur.click(await screen.findByRole('button', { name: 'Copier le mot de passe' }));

    expect(await navigator.clipboard.readText()).toBe('Kp7!xz2Lm#9qRt');
    expect(screen.getByText('Mot de passe copié dans le presse-papiers.')).toBeInTheDocument();
  });

  it('RG23 : un e-mail déjà utilisé marque le champ et garde la saisie', async () => {
    servirLesComptes();
    enregistrerLesRequetes(
      'post',
      '/users',
      refus(409, 'Cet e-mail est déjà utilisé par un autre compte.'),
    );
    await ouvrirComptes();
    await attendreLaListe();
    await remplir({
      prenom: 'Lucas',
      nom: 'Morel',
      email: 'marc.l@plumbly.test',
      role: 'TECHNICIEN',
    });

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le compte' }));

    expect(await within(formulaire()).findByRole('alert')).toHaveTextContent(
      'Cet e-mail est déjà utilisé par un autre compte.',
    );
    const email = within(formulaire()).getByLabelText('Adresse e-mail (obligatoire)');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Cet e-mail est déjà utilisé.');
    expect(within(formulaire()).getByLabelText('Prénom (obligatoire)')).toHaveValue('Lucas');
  });

  it('US03 : refuse un formulaire incomplet sans appeler l’API', async () => {
    servirLesComptes();
    const creations = enregistrerLesRequetes('post', '/users', () => HttpResponse.json({}));
    await ouvrirComptes();
    await attendreLaListe();
    await remplir({ prenom: 'Lucas', email: 'pas-un-email' });

    await userEvent.click(within(formulaire()).getByRole('button', { name: 'Créer le compte' }));

    expect(within(formulaire()).getByLabelText('Nom (obligatoire)')).toHaveAccessibleDescription(
      'Saisissez le nom.',
    );
    expect(within(formulaire()).getByLabelText('Adresse e-mail (obligatoire)')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(within(formulaire()).getByLabelText('Rôle (obligatoire)')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(creations).toHaveLength(0);
  });

  it('US03 : modifie un compte en n’envoyant que les champs changés', async () => {
    servirLesComptes();
    const modifications = enregistrerLesRequetes('patch', '/users/2', () =>
      HttpResponse.json(
        fabriquerCompte({
          id: 2,
          nom: 'Técher',
          prenom: 'Marc',
          email: 'marc.l@plumbly.test',
          role: 'GESTIONNAIRE',
        }),
      ),
    );
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.click(
      screen.getByRole('button', { name: 'Modifier le compte de Marc Técher' }),
    );
    expect(
      within(formulaire()).getByRole('heading', { name: 'Modifier le compte de Marc Técher' }),
    ).toBeInTheDocument();
    await remplir({ role: 'GESTIONNAIRE' });
    await userEvent.click(
      within(formulaire()).getByRole('button', { name: 'Enregistrer les modifications' }),
    );

    expect(await screen.findByText('Compte de Marc Técher enregistré.')).toBeInTheDocument();
    expect(modifications.map(({ corps }) => JSON.parse(corps) as unknown)).toEqual([
      { role: 'GESTIONNAIRE' },
    ]);
    expect(within(ligne('Marc Técher')).getByText('Gestionnaire')).toBeInTheDocument();
    expect(
      within(formulaire()).getByRole('heading', { name: 'Créer un compte' }),
    ).toBeInTheDocument();
  });

  it('US03 : sur son propre compte, l’administrateur ne peut pas changer son rôle', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.click(
      screen.getByRole('button', { name: 'Modifier le compte de Nadia Hoarau' }),
    );

    const role = within(formulaire()).getByLabelText('Rôle (obligatoire)');
    expect(role).toBeDisabled();
    expect(role).toHaveAccessibleDescription(
      'Vous ne pouvez pas retirer votre propre rôle d’administrateur.',
    );
  });

  it('US03 : désactive un compte après confirmation', async () => {
    servirLesComptes();
    const desactivations = enregistrerLesRequetes('post', '/users/2/deactivate', () =>
      HttpResponse.json(
        fabriquerCompte({
          id: 2,
          nom: 'Técher',
          prenom: 'Marc',
          email: 'marc.l@plumbly.test',
          actif: false,
        }),
      ),
    );
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.click(
      screen.getByRole('button', { name: 'Désactiver le compte de Marc Técher' }),
    );
    const fenetre = screen.getByRole('dialog', { name: 'Désactiver le compte de Marc Técher ?' });
    expect(fenetre).toHaveTextContent(
      'L’utilisateur ne pourra plus se connecter. Ses données restent dans l’historique.',
    );
    await userEvent.click(
      within(fenetre).getByRole('button', { name: 'Confirmer la désactivation' }),
    );

    expect(await screen.findByText('Compte de Marc Técher désactivé.')).toBeInTheDocument();
    expect(desactivations).toHaveLength(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(ligne('Marc Técher')).getByText('Désactivé')).toBeInTheDocument();
    expect(screen.getByText('4 comptes · 2 actifs · 2 désactivés')).toBeInTheDocument();
  });

  it('US03 : « Annuler » dans la confirmation ne désactive rien', async () => {
    servirLesComptes();
    const desactivations = enregistrerLesRequetes('post', '/users/2/deactivate', () =>
      HttpResponse.json({}),
    );
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.click(
      screen.getByRole('button', { name: 'Désactiver le compte de Marc Técher' }),
    );
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }),
    );

    expect(desactivations).toHaveLength(0);
    expect(within(ligne('Marc Técher')).getByText('Actif')).toBeInTheDocument();
  });

  it('US03 : réactive un compte désactivé', async () => {
    servirLesComptes();
    enregistrerLesRequetes('post', '/users/4/activate', () =>
      HttpResponse.json(
        fabriquerCompte({ id: 4, nom: 'Lebon', prenom: 'Julien', email: 'julien.b@plumbly.test' }),
      ),
    );
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.click(
      screen.getByRole('button', { name: 'Activer le compte de Julien Lebon' }),
    );

    expect(await screen.findByText('Compte de Julien Lebon réactivé.')).toBeInTheDocument();
    expect(within(ligne('Julien Lebon')).getByText('Actif')).toBeInTheDocument();
  });

  it('US03 : un gestionnaire voit « Accès refusé », sans redirection ni lecture des comptes', async () => {
    const lectures = servirLesComptes();
    await ouvrirComptes(SOPHIE);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Accès refusé : cette page est réservée aux administrateurs.',
    );
    expect(window.location.pathname).toBe('/comptes');
    expect(lectures).toHaveLength(0);
    expect(screen.queryByRole('link', { name: 'Comptes' })).not.toBeInTheDocument();
  });

  it('US03 : le lien « Comptes » n’apparaît que pour l’administrateur', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    expect(screen.getByRole('link', { name: 'Comptes' })).toHaveAttribute('aria-current', 'page');
  });

  it('US03 : une liste illisible affiche une erreur avec « Réessayer »', async () => {
    serveurApi.use(http.get(urlApi('/users'), () => HttpResponse.error()));
    await ouvrirComptes();

    const alerte = await screen.findByRole('alert');
    expect(within(alerte).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

describe('filtres de la page Comptes (US03)', () => {
  // Chaque en-tête de ligne commence par les deux initiales décoratives (aria-hidden).
  const nomsAffiches = () =>
    screen
      .getAllByRole('rowheader')
      .map((entete) => entete.textContent?.slice(2).replace('Votre compte', ''));
  const filtres = () => screen.getByRole('search', { name: 'Filtrer les comptes' });

  it('US03 : la recherche trouve un compte sans tenir compte des accents ni des majuscules', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.type(within(filtres()).getByLabelText('Rechercher'), 'TECHER');

    expect(nomsAffiches()).toEqual(['Marc Técher']);
    expect(within(filtres()).getByRole('status')).toHaveTextContent('1 sur 4 comptes');
  });

  it('US03 : la recherche porte aussi sur l’e-mail et sur le prénom suivi du nom', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();
    const recherche = within(filtres()).getByLabelText('Rechercher');

    await userEvent.type(recherche, 'gestion@');
    expect(nomsAffiches()).toEqual(['Sophie Martin']);

    await userEvent.clear(recherche);
    await userEvent.type(recherche, 'julien leb');
    expect(nomsAffiches()).toEqual(['Julien Lebon']);
  });

  it('US03 : combine le rôle et l’état', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.selectOptions(within(filtres()).getByLabelText('Rôle'), 'Technicien');
    expect(nomsAffiches()).toEqual(['Julien Lebon', 'Marc Técher']);

    await userEvent.selectOptions(within(filtres()).getByLabelText('État'), 'Désactivés');
    expect(nomsAffiches()).toEqual(['Julien Lebon']);
  });

  it('US03 : sans résultat, le dit et propose d’effacer les filtres', async () => {
    servirLesComptes();
    await ouvrirComptes();
    await attendreLaListe();

    await userEvent.type(within(filtres()).getByLabelText('Rechercher'), 'personne');

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Aucun compte ne correspond aux filtres.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    expect(nomsAffiches()).toHaveLength(4);
    expect(within(filtres()).getByLabelText('Rechercher')).toHaveValue('');
  });

  it('US03 : un compte réactivé sort de la liste filtrée sur « Désactivés », sans relire l’API', async () => {
    const lectures = servirLesComptes();
    enregistrerLesRequetes('post', '/users/4/activate', () =>
      HttpResponse.json(
        fabriquerCompte({ id: 4, nom: 'Lebon', prenom: 'Julien', email: 'julien.b@plumbly.test' }),
      ),
    );
    await ouvrirComptes();
    await attendreLaListe();
    await userEvent.selectOptions(within(filtres()).getByLabelText('État'), 'Désactivés');

    await userEvent.click(
      screen.getByRole('button', { name: 'Activer le compte de Julien Lebon' }),
    );

    expect(await screen.findByText('Aucun compte ne correspond aux filtres.')).toBeInTheDocument();
    expect(lectures).toHaveLength(1);
  });
});
