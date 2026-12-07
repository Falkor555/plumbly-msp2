import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LIEN } from '../commun/classes';
import { Logo } from '../commun/Logo';

/*
 * Mentions légales et politique de confidentialité (US35, cahier des charges 6.2). Page publique,
 * sans appel réseau ni formulaire. Le texte reprend les choix du cahier des charges : il ne promet
 * rien que l'application ne fasse pas (l'anonymisation sur demande reste une évolution).
 */

const FOCUS =
  'rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{titre}</h2>
      {children}
    </section>
  );
}

const DUREES: { donnees: string; duree: string }[] = [
  {
    donnees: 'Clients, adresses, interventions et signatures',
    duree: '3 ans après la dernière intervention (durée proposée à l’entreprise)',
  },
  {
    donnees: 'Journaux des connexions et des accès refusés',
    duree: '6 mois, puis suppression automatique',
  },
  {
    donnees: 'Résultats de l’assistant de saisie',
    duree: '6 mois, puis suppression automatique',
  },
  {
    donnees: 'Session de connexion (cookie)',
    duree: '7 jours au plus, effacée à la déconnexion',
  },
];

export function PageConfidentialite() {
  return (
    <div className="min-h-dvh bg-fond text-anthracite">
      <header className="border-b border-bordure bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 md:px-8">
          <Link to="/" className={`inline-block ${FOCUS}`}>
            <Logo className="h-8 w-auto" libelle="Plumbly, retour à l'accueil" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-10 px-4 py-10 md:px-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">Mentions légales et confidentialité</h1>
          <p className="text-gris-texte">
            Plumbly est un projet de démonstration. Les données qu’il contient sont fictives.
          </p>
        </header>

        <Section titre="Éditeur et hébergement">
          <p>
            L’application est éditée par l’entreprise de plomberie qui l’utilise. Pour la
            démonstration, il s’agit d’une entreprise fictive. L’application tourne sur le poste de
            démonstration, avec Docker : aucun hébergeur n’intervient.
          </p>
        </Section>

        <Section titre="Responsable du traitement">
          <p>
            L’entreprise qui utilise Plumbly est responsable du traitement des données de ses
            clients et de ses techniciens. Elle tient le registre des traitements avant toute mise
            en production.
          </p>
        </Section>

        <Section titre="Données traitées et finalités">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Clients</strong> : nom, téléphone, e-mail et adresse, pour organiser les
              interventions (exécution du contrat de prestation).
            </li>
            <li>
              <strong>Signature à la clôture</strong> : image de la signature et nom du signataire,
              pour prouver la réalisation de l’intervention (exécution du contrat). Seule l’image
              finale est gardée : ni la pression ni la vitesse du tracé, ni géolocalisation.
            </li>
            <li>
              <strong>Techniciens et comptes</strong> : identité, e-mail, planning et mot de passe
              haché, pour planifier les tournées et sécuriser l’accès.
            </li>
            <li>
              <strong>Journal des actions</strong> : auteur, date et type d’action, sans mot de
              passe ni coordonnées complètes, pour tracer les changements et les accès refusés
              (intérêt légitime : la sécurité de l’application).
            </li>
          </ul>
        </Section>

        <Section titre="Durées de conservation">
          <table className="w-full border-collapse overflow-hidden rounded-lg bg-white text-sm">
            <caption className="sr-only">Durée de conservation de chaque type de donnée</caption>
            <thead>
              <tr className="border-b border-bordure text-left">
                <th scope="col" className="px-3 py-2 font-semibold">
                  Données
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Durée
                </th>
              </tr>
            </thead>
            <tbody>
              {DUREES.map(({ donnees, duree }) => (
                <tr key={donnees} className="border-b border-bordure last:border-0">
                  <td className="px-3 py-2">{donnees}</td>
                  <td className="px-3 py-2">{duree}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section titre="Destinataires">
          <p>
            Les données ne sont ni vendues ni cédées. Deux services extérieurs peuvent les voir
            passer :
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Anthropic</strong>, si l’entreprise active l’assistant de saisie (désactivé
              par défaut) : le texte d’une demande lui est envoyé sans le nom, les coordonnées ni
              l’adresse du client quand ils sont reconnus, et n’est pas enregistré dans Plumbly.
            </li>
            <li>
              <strong>Google Fonts</strong>, qui fournit les polices de l’interface : votre
              navigateur lui transmet votre adresse IP en les téléchargeant.
            </li>
          </ul>
        </Section>

        <Section titre="Cookies et stockage">
          <p>
            Plumbly n’utilise qu’un cookie, strictement nécessaire : il garde votre session ouverte.
            Il n’est pas lisible par le code de la page et ne sert à aucune mesure d’audience ni à
            la publicité. Aucune donnée n’est gardée dans le stockage du navigateur.
          </p>
        </Section>

        <Section titre="Vos droits">
          <p>
            Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, la
            limitation du traitement ou vous y opposer. Adressez votre demande à l’entreprise qui
            vous a fourni la prestation ou qui vous emploie. En cas de désaccord, vous pouvez saisir
            la CNIL.
          </p>
          <p>
            Dans cette version, l’entreprise répond à une demande d’accès par l’export CSV des
            clients ; l’anonymisation d’un client sur demande est prévue dans une version suivante.
          </p>
        </Section>

        <p>
          <Link to="/" className={LIEN}>
            Retour à l’accueil
          </Link>
        </p>
      </main>
    </div>
  );
}
