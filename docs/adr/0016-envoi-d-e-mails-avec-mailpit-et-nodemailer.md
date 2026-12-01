# 0016. Envoi d'e-mails avec nodemailer, et Mailpit en développement

- **Statut** : Proposée
- **Date** : 2026-12-01
- **Décideurs** : Loïc BOTSY, Arnaud BIDEL

## Contexte

La réinitialisation du mot de passe (US04) envoie un lien par e-mail : c'est le premier e-mail de Plumbly. Il faut un moyen d'envoyer depuis l'API, et un serveur d'e-mails de développement pour lire le lien sans jamais écrire à une vraie adresse.

Contraintes :

- aucune nouvelle dépendance sans accord du binôme ; les tests ne dépendent d'aucun serveur d'e-mails ;
- le code ne doit pas être lié à l'outil de développement : en production, seul le serveur SMTP change ;
- un échec d'envoi ne doit ni révéler qu'un compte existe, ni faire apparaître l'adresse ou le lien dans les logs.

## Décision

1. **nodemailer** (licence MIT-0, sans dépendance, types TypeScript fournis) envoie les e-mails en SMTP. Un seul fichier l'importe, `backend/src/emails/envoi-des-emails-smtp.ts`, derrière la classe abstraite `EnvoiDesEmails` : les services l'injectent, les tests la remplacent par un faux.
2. **Mailpit** (`axllent/mailpit`, version exacte) est ajouté au `docker-compose.yml` : il capture tous les e-mails et les montre sur http://localhost:8025. Son port SMTP reste sur le réseau interne ; son interface n'est ouverte que sur `127.0.0.1`.
3. **Réglages par variables** : `SMTP_HOST`, `SMTP_PORT`, `MAIL_EXPEDITEUR`, `URL_FRONT`. L'adresse du front vient de la configuration, jamais de l'en-tête `Host` de la requête.
4. **E-mails en texte brut** : ni HTML à échapper, ni image.
5. **L'envoi n'est pas attendu par la réponse HTTP** : la durée de la réponse ne trahit pas un compte. Un échec laisse une trace dans les logs (e-mail masqué et code d'erreur seulement).

## Alternatives envisagées

| Option | Avantages | Inconvénients |
| --- | --- | --- |
| nodemailer (retenue) | Référence de Node, sans dépendance ; gère l'encodage des en-têtes, TLS et les délais ; changer de serveur ne change que la configuration | Une dépendance à suivre |
| SMTP écrit à la main (`node:net`) | Aucune dépendance | Dialogue SMTP, encodage MIME, accents, TLS et injection d'en-têtes à écrire et tester : risqué pour un message qui porte un jeton |
| API HTTP de Mailpit | Un simple `fetch` | Lie le code à un outil de développement : rien ne fonctionnerait avec un vrai serveur |
| Service d'envoi tiers (Brevo, Mailjet…) | Prêt pour la production | Compte et clé secrète ; données personnelles envoyées à un tiers ; inutile pour une démonstration locale |

## Conséquences

- **Positives** : parcours US04 démontrable en local ; aucun e-mail réel en développement ; tests indépendants du réseau.
- **Négatives** : un service Docker de plus. Mailpit garde les e-mails en mémoire : ils disparaissent quand son conteneur est recréé. Un e-mail dont l'envoi échoue n'est pas renvoyé : l'utilisateur refait une demande.
- **À faire avant une mise en production (hors périmètre)** : authentification et TLS obligatoires vers le serveur SMTP, par des variables d'environnement ; domaine d'envoi signé (SPF, DKIM).
