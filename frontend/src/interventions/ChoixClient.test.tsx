import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import {
  fabriquerClient,
  heleneDeTest,
  listePaginee,
  servirLesClients,
} from '../test/clientsDeTest';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { ChoixClient } from './ChoixClient';

function afficher(props: Partial<Parameters<typeof ChoixClient>[0]> = {}) {
  const onClient = vi.fn();
  const onAdresse = vi.fn();
  render(
    <ChoixClient
      client={null}
      adresseId={null}
      onClient={onClient}
      onAdresse={onAdresse}
      {...props}
    />,
  );
  return { onClient, onAdresse, utilisateur: userEvent.setup() };
}

async function rechercher(utilisateur: ReturnType<typeof userEvent.setup>, texte: string) {
  await utilisateur.type(screen.getByLabelText('Client'), texte);
  await utilisateur.click(screen.getByRole('button', { name: 'Rechercher' }));
}

describe('choix du client et de l’adresse (US14)', () => {
  it('US14 : demande au moins deux caractères avant de chercher, sans appeler l’API', async () => {
    const requetes = servirLesClients([heleneDeTest()]);
    const { utilisateur } = afficher();

    await rechercher(utilisateur, ' H ');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Saisissez au moins 2 caractères pour rechercher un client.',
    );
    expect(screen.getByLabelText('Client')).toHaveAttribute('aria-invalid', 'true');
    expect(requetes).toEqual([]);
  });

  it('US14 : propose les clients trouvés et rend celui qui est choisi', async () => {
    const helene = heleneDeTest();
    const requetes = servirLesClients([helene]);
    const { onClient, utilisateur } = afficher();

    await rechercher(utilisateur, 'Payet');
    await utilisateur.click(await screen.findByRole('button', { name: /Hélène Payet/ }));

    expect(onClient).toHaveBeenCalledWith(helene);
    expect(requetes[0]?.get('recherche')).toBe('Payet');
    expect(requetes[0]?.get('limit')).toBe('10');
  });

  it('US14 : dit quand aucun client ne correspond', async () => {
    servirLesClients([heleneDeTest()]);
    const { utilisateur } = afficher();

    await rechercher(utilisateur, 'Grondin');

    expect(
      await screen.findByText('Aucun client ne correspond à cette recherche.'),
    ).toBeInTheDocument();
  });

  it('US14 : invite à préciser la recherche quand il y a plus de 10 clients', async () => {
    const helene = heleneDeTest();
    serveurApi.use(
      http.get(urlApi('/clients'), () =>
        HttpResponse.json(listePaginee([helene], { limit: 10, total: 12, totalPages: 2 })),
      ),
    );
    const { utilisateur } = afficher();

    await rechercher(utilisateur, 'Pa');

    expect(
      await screen.findByText(/12 clients trouvés : seuls les 10 premiers sont affichés/),
    ).toBeInTheDocument();
  });

  it('US14 : signale un client trouvé qui n’a aucune adresse en service', async () => {
    servirLesClients([fabriquerClient({ id: 9, nomAffiche: 'Sans Domicile', adresses: [] })]);
    const { utilisateur } = afficher();

    await rechercher(utilisateur, 'Sans');

    expect(await screen.findByRole('button', { name: /Sans adresse/ })).toBeInTheDocument();
  });

  it('US14 : affiche le message de l’API quand la recherche échoue', async () => {
    serveurApi.use(
      http.get(urlApi('/clients'), () =>
        HttpResponse.json({ statusCode: 500, message: 'Erreur interne' }, { status: 500 }),
      ),
    );
    const { utilisateur } = afficher();

    await rechercher(utilisateur, 'Payet');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Une erreur est survenue. Réessayez plus tard.',
    );
  });

  it('US14 : propose les adresses du client choisi, complément compris, et rend celle cochée', async () => {
    const helene = heleneDeTest();
    const { onAdresse, utilisateur } = afficher({ client: helene });

    await utilisateur.click(screen.getByLabelText('3 chemin des Tamarins, 97430 Le Tampon'));

    expect(screen.getByLabelText('12 rue des Lilas, Bât. B, 97400 Saint-Denis')).not.toBeChecked();
    expect(onAdresse).toHaveBeenCalledWith(71);
  });

  it('US14 : ne propose aucune adresse pour un client qui n’en a plus en service', () => {
    afficher({ client: { ...heleneDeTest(), adresses: [] } });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ce client n’a aucune adresse en service : ajoutez-en une depuis sa fiche.',
    );
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('US14 : « Changer de client » revient à la recherche', async () => {
    const { onClient, utilisateur } = afficher({ client: heleneDeTest(), adresseId: 70 });

    await utilisateur.click(screen.getByRole('button', { name: 'Changer de client' }));

    expect(onClient).toHaveBeenCalledWith(null);
  });
});
