import { lireConfigurationEmails, lireUrlFront } from './configuration-emails.js';

describe('réglages de l’envoi d’e-mails (US04)', () => {
  it('US04 : sans réglage, ou avec des variables vides, prend les valeurs du développement', () => {
    const attendue = {
      hote: 'localhost',
      port: 1025,
      expediteur: 'Plumbly <no-reply@plumbly.local>',
    };

    expect(lireConfigurationEmails({})).toEqual(attendue);
    expect(lireConfigurationEmails({ SMTP_HOST: '', SMTP_PORT: ' ', MAIL_EXPEDITEUR: '' })).toEqual(
      attendue,
    );
    expect(lireUrlFront({ URL_FRONT: '' })).toBe('http://localhost:5173');
  });

  it('US04 : reprend les valeurs de l’environnement', () => {
    expect(
      lireConfigurationEmails({
        SMTP_HOST: 'mailpit',
        SMTP_PORT: '2525',
        MAIL_EXPEDITEUR: 'Test <test@plumbly.local>',
      }),
    ).toEqual({ hote: 'mailpit', port: 2525, expediteur: 'Test <test@plumbly.local>' });
  });

  it.each(['abc', '0', '65536', '10.5', '-1'])(
    'US04 : refuse SMTP_PORT=%s au démarrage',
    (port) => {
      expect(() => lireConfigurationEmails({ SMTP_PORT: port })).toThrow('SMTP_PORT doit être');
    },
  );

  it('US04 : retire la barre finale de URL_FRONT, pour un lien bien formé', () => {
    expect(lireUrlFront({ URL_FRONT: 'https://plumbly.test/' })).toBe('https://plumbly.test');
  });

  it.each(['plumbly.test', 'javascript:alert(1)', 'ftp://plumbly.test'])(
    'US04 : refuse URL_FRONT=%s au démarrage',
    (url) => {
      expect(() => lireUrlFront({ URL_FRONT: url })).toThrow('URL_FRONT doit être');
    },
  );
});
