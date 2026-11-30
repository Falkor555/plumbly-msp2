import { AnalyseurDesactive } from './analyseur-desactive.js';
import { choisirAnalyseur, lireIaActivee } from './choisir-analyseur.js';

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

  it('ADR 0012 : par défaut, l’analyseur est désactivé et rien n’est signalé', () => {
    const logger = { warn: vi.fn() };

    const analyseur = choisirAnalyseur({}, logger);

    expect(analyseur).toBeInstanceOf(AnalyseurDesactive);
    expect(analyseur.actif).toBe(false);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('ADR 0012 : IA_ACTIVEE=true sans client Anthropic branché reste désactivé et le signale', () => {
    const logger = { warn: vi.fn() };

    const analyseur = choisirAnalyseur({ IA_ACTIVEE: 'true' }, logger);

    expect(analyseur.actif).toBe(false);
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('ADR 0012 : l’analyseur désactivé ne propose jamais rien', async () => {
    expect(await new AnalyseurDesactive().analyser()).toEqual({ statut: 'INDISPONIBLE' });
  });
});
