import { AnalyseurClaude } from './analyseur-claude.js';
import { AnalyseurDesactive } from './analyseur-desactive.js';
import { choisirAnalyseur, lireIaActivee } from './choisir-analyseur.js';
import { creerClientClaude } from './client-claude.js';

describe('choix de l’analyseur au démarrage (ADR 0012, point 4)', () => {
  it.each([
    ['absente', {}],
    ['vide', { IA_ACTIVEE: '' }],
    ['false', { IA_ACTIVEE: 'false' }],
  ])('ADR 0012 : IA_ACTIVEE %s désactive l’assistant', (_cas, env) => {
    expect(lireIaActivee(env)).toBe(false);
  });

  it('ADR 0012 : IA_ACTIVEE=true active l’assistant', () => {
    expect(lireIaActivee({ IA_ACTIVEE: 'true' })).toBe(true);
  });

  it.each(['oui', 'TRUE', '1', 'ture'])(
    'ADR 0012 : IA_ACTIVEE=%s arrête le démarrage au lieu de deviner',
    (valeur) => {
      expect(() => lireIaActivee({ IA_ACTIVEE: valeur })).toThrow(
        'IA_ACTIVEE doit valoir true ou false.',
      );
    },
  );

  it('ADR 0012 : par défaut, l’analyseur est désactivé et aucun client n’est créé', () => {
    const creerClient = vi.fn();

    const analyseur = choisirAnalyseur({}, creerClient);

    expect(analyseur).toBeInstanceOf(AnalyseurDesactive);
    expect(analyseur.actif).toBe(false);
    expect(creerClient).not.toHaveBeenCalled();
  });

  it('ADR 0012 : IA_ACTIVEE=true branche l’adaptateur Claude', () => {
    const creerClient = vi.fn().mockReturnValue({ create: vi.fn() });

    const analyseur = choisirAnalyseur({ IA_ACTIVEE: 'true' }, creerClient);

    expect(analyseur).toBeInstanceOf(AnalyseurClaude);
    expect(analyseur.actif).toBe(true);
  });

  it('ADR 0012 : IA_ACTIVEE=true sans ANTHROPIC_API_KEY arrête le démarrage', () => {
    expect(() => creerClientClaude({ IA_ACTIVEE: 'true', ANTHROPIC_API_KEY: ' ' })).toThrow(
      'IA_ACTIVEE=true exige ANTHROPIC_API_KEY dans backend/.env.',
    );
  });

  it('ADR 0012 : le client du SDK est créé sans appel réseau, avec la clé de l’environnement', () => {
    const client = creerClientClaude({ ANTHROPIC_API_KEY: 'cle-fictive' });

    expect(typeof client.create).toBe('function');
  });

  it('ADR 0012 : l’analyseur désactivé ne propose jamais rien', async () => {
    expect(await new AnalyseurDesactive().analyser()).toEqual({ statut: 'INDISPONIBLE' });
  });
});
