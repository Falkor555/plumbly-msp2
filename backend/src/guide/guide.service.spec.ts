import type { GuideRepository } from './guide.repository.js';
import { GuideService } from './guide.service.js';

function creerService(versionVue: number | null) {
  const depot = {
    lireVersionVue: vi.fn().mockResolvedValue(versionVue),
    enregistrerVersionVue: vi.fn().mockResolvedValue(undefined),
  };
  return { service: new GuideService(depot as unknown as GuideRepository), depot };
}

describe('GuideService', () => {
  it.each([null, 1])('RG36 : renvoie la version vue par l’utilisateur (%s)', async (versionVue) => {
    const { service, depot } = creerService(versionVue);

    const etat = await service.consulter(7);

    expect(etat).toEqual({ versionVue });
    expect(depot.lireVersionVue).toHaveBeenCalledExactlyOnceWith(7);
  });

  it('RG37 : enregistre la version pour l’utilisateur connecté', async () => {
    const { service, depot } = creerService(null);

    await service.enregistrer(7, 2);

    expect(depot.enregistrerVersionVue).toHaveBeenCalledExactlyOnceWith(7, 2);
  });

  it('RG37 : laisse remonter une panne de la base au lieu de la masquer', async () => {
    const { service, depot } = creerService(null);
    depot.enregistrerVersionVue.mockRejectedValue(new Error('base indisponible'));

    await expect(service.enregistrer(7, 1)).rejects.toThrow('base indisponible');
  });
});
