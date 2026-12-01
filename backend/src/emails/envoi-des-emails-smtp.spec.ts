import { createServer, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { codeDErreur } from './envoi-des-emails.js';
import { EnvoiDesEmailsSmtp } from './envoi-des-emails-smtp.js';

/*
 * Serveur SMTP minimal sur un port libre de la boucle locale : l'envoi est vérifié jusqu'aux octets
 * échangés, sans Mailpit ni réseau.
 */
let serveur: Server;
let commandes: string[];
let message: string;
let reponseAuDestinataire: string;

function repondre(prise: Socket): void {
  let enMessage = false;
  prise.write('220 test ESMTP\r\n');
  prise.on('data', (octets) => {
    const texte = octets.toString('utf8');
    if (enMessage) {
      message += texte;
      if (message.endsWith('\r\n.\r\n')) {
        enMessage = false;
        prise.write('250 recu\r\n');
      }
      return;
    }
    for (const commande of texte.split('\r\n').filter((ligne) => ligne !== '')) {
      commandes.push(commande);
      if (commande.startsWith('RCPT')) prise.write(reponseAuDestinataire);
      else if (commande === 'DATA') {
        enMessage = true;
        prise.write('354 allez-y\r\n');
      } else prise.write('250 ok\r\n');
    }
  });
  prise.on('error', () => prise.destroy());
}

function envoi(): EnvoiDesEmailsSmtp {
  return new EnvoiDesEmailsSmtp({
    hote: '127.0.0.1',
    port: (serveur.address() as AddressInfo).port,
    expediteur: 'Plumbly <no-reply@plumbly.local>',
  });
}

beforeEach(async () => {
  commandes = [];
  message = '';
  reponseAuDestinataire = '250 ok\r\n';
  serveur = createServer(repondre);
  await new Promise<void>((resolve) => serveur.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => serveur.close(resolve));
});

const EMAIL = { a: 'sophie@test.re', sujet: 'Sujet', texte: 'Bonjour Sophie' };

describe('envoi SMTP (US04)', () => {
  it('US04 : envoie un message en texte brut, de l’expéditeur configuré au seul destinataire', async () => {
    await envoi().envoyer(EMAIL);

    expect(commandes).toContain('MAIL FROM:<no-reply@plumbly.local>');
    expect(commandes.filter((commande) => commande.startsWith('RCPT'))).toEqual([
      'RCPT TO:<sophie@test.re>',
    ]);
    expect(message).toContain('Content-Type: text/plain');
    expect(message).toContain('Bonjour Sophie');
  });

  it('TS-07 : une virgule dans l’adresse n’ajoute pas de destinataire', async () => {
    await envoi()
      .envoyer({ ...EMAIL, a: 'pirate@test.re,sophie@test.re' })
      .catch(() => undefined);

    const destinataires = commandes.filter((commande) => commande.startsWith('RCPT'));
    expect(destinataires.length).toBeLessThanOrEqual(1);
    expect(destinataires).not.toContain('RCPT TO:<pirate@test.re>');
  });

  it('US04 : rejette si le serveur refuse le destinataire, avec un code sans adresse', async () => {
    reponseAuDestinataire = '550 sophie@test.re inconnue\r\n';

    const erreur: unknown = await envoi()
      .envoyer(EMAIL)
      .catch((cause: unknown) => cause);

    expect(erreur).toBeInstanceOf(Error);
    expect(codeDErreur(erreur)).toBe('EENVELOPE');
  });
});

describe('codeDErreur', () => {
  it('TS-07 : ne rend que le code, ou le nom de l’erreur, jamais son message', () => {
    expect(codeDErreur(Object.assign(new Error('secret'), { code: 'ECONNREFUSED' }))).toBe(
      'ECONNREFUSED',
    );
    expect(codeDErreur(new TypeError('secret'))).toBe('TypeError');
    expect(codeDErreur('secret')).toBe('erreur inconnue');
  });
});
