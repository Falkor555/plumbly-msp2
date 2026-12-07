import { Link } from 'react-router';
import { Logo } from '../commun/Logo';
import { ApercuCompteRendu, ApercuDemandes, ApercuPlanning, ApercuTournee } from './Apercus';
import { Icone, type NomIcone } from './Icone';

/*
 * US35 : page publique de présentation, affichée à la racine sans session (#78). Refaite d'après
 * la référence docs/design/04-maquettes/ordinateur/page-vitrine/code.html avec les jetons de la
 * charte. Sans appel réseau ni formulaire : la demande de démonstration de la maquette n'a ni
 * route ni user story, elle est remplacée par l'accès à la connexion.
 */

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';
const BOUTON_PRINCIPAL = `inline-flex h-11 items-center justify-center gap-2 rounded bg-sarcelle px-5 font-semibold text-white hover:bg-sarcelle-profonde ${FOCUS}`;
const BOUTON_SECONDAIRE = `inline-flex h-11 items-center justify-center gap-2 rounded border border-gray-300 bg-white px-5 font-semibold text-anthracite hover:bg-gray-100 ${FOCUS}`;
const LIEN_DE_NAVIGATION = `rounded px-1 text-sm font-semibold text-anthracite hover:text-sarcelle-profonde hover:underline ${FOCUS}`;
const SURTITRE = 'text-xs font-semibold tracking-wide text-sarcelle uppercase';
const CARTE = 'rounded-lg border border-bordure bg-white p-5';
const SECTION = 'mx-auto max-w-6xl px-4 py-16 md:px-8';

const CONSTATS: { icone: NomIcone; titre: string; texte: string }[] = [
  {
    icone: 'calendrierBarre',
    titre: 'Un planning difficile à partager',
    texte:
      'Horaires incertains, peu de visibilité sur la journée des techniciens et du temps perdu à rappeler les équipes pour savoir qui est où.',
  },
  {
    icone: 'fleches',
    titre: 'Des affectations peu visibles',
    texte:
      'Doubles affectations, oublis de demandes urgentes et allers-retours entre le bureau et le terrain pour décaler un créneau.',
  },
  {
    icone: 'dossier',
    titre: 'Des comptes rendus introuvables',
    texte:
      'Notes manuscrites illisibles ou perdues : impossible de retrouver ce qui a été fait lors d’un passage chez un client.',
  },
];

const ETAPES = [
  {
    titre: 'Planifier les interventions',
    texte: 'Création rapide des demandes et placement clair dans la journée, sans rien oublier.',
  },
  {
    titre: 'Affecter les techniciens',
    texte:
      'Chaque créneau a son technicien : les chevauchements sont signalés avant d’enregistrer.',
  },
  {
    titre: 'Suivre les statuts',
    texte: 'À planifier, Planifiée, En cours, Terminée : l’avancement se lit d’un coup d’œil.',
  },
  {
    titre: 'Garder un compte rendu',
    texte: 'Le technicien saisit son compte rendu sur son téléphone en terminant l’intervention.',
  },
];

const POINTS_COORDINATEUR = [
  ['Planning journalier', 'vue d’ensemble de toute l’équipe sur une seule grille.'],
  ['Demandes à planifier', 'les urgences repérées dès leur création.'],
  ['Affectation explicite', 'au bon technicien, sans chevauchement de créneaux.'],
  ['Suivi d’avancement', 'interventions en cours et retards visibles en continu.'],
  ['Comptes rendus', 'lisibles dès que le technicien termine l’intervention.'],
];

const POINTS_TECHNICIEN = [
  ['Tournée du jour ordonnée', 'les interventions classées par ordre horaire.'],
  ['Fiche claire', 'adresse complète et coordonnées du client à appeler.'],
  ['Démarrer en un geste', 'passage à « En cours » à l’arrivée sur le chantier.'],
  ['Compte rendu textuel', 'les opérations effectuées et le matériel posé.'],
  ['Clôture propre', '« Terminée » met à jour le planning du bureau.'],
];

const FONCTIONNALITES: { icone: NomIcone; titre: string; texte: string }[] = [
  {
    icone: 'calendrier',
    titre: 'Planning opérationnel',
    texte: 'Vue jour et semaine de toute l’équipe, pour repérer les créneaux libres.',
  },
  {
    icone: 'liste',
    titre: 'Gestion des demandes',
    texte: 'Réception, qualification et urgence des demandes en attente de planification.',
  },
  {
    icone: 'equipe',
    titre: 'Affectation des techniciens',
    texte: 'Le bon technicien au bon créneau, selon ses disponibilités.',
  },
  {
    icone: 'suivi',
    titre: 'Suivi des statuts',
    texte: 'Quatre statuts simples, partagés par le bureau et le terrain.',
  },
  {
    icone: 'note',
    titre: 'Comptes rendus textuels',
    texte: 'Rédigés sur le téléphone, sans ressaisie au bureau.',
  },
  {
    icone: 'historique',
    titre: 'Historique et traçabilité',
    texte: 'Toutes les interventions passées d’un client, et le journal des actions.',
  },
];

const BENEFICES: { icone: NomIcone; titre: string; texte: string }[] = [
  {
    icone: 'oeil',
    titre: 'Une vision claire de la journée',
    texte: 'Fini le flou : chacun sait où il doit être et ce qu’il a à faire.',
  },
  {
    icone: 'balance',
    titre: 'Une charge mieux répartie',
    texte: 'Les tournées s’équilibrent et les urgences trouvent leur place.',
  },
  {
    icone: 'bouclier',
    titre: 'Une trace de chaque intervention',
    texte: 'Les comptes rendus restent consultables pour tout litige ou passage futur.',
  },
];

function ListeDePoints({ points }: { points: string[][] }) {
  return (
    <ul className="space-y-3">
      {points.map(([titre, texte]) => (
        <li key={titre} className="flex gap-2">
          <Icone nom="coche" className="mt-0.5 size-5 shrink-0 text-sarcelle" />
          <span>
            <strong className="font-semibold">{titre} :</strong>{' '}
            <span className="text-gris-texte">{texte}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PageVitrine() {
  return (
    <div className="min-h-dvh bg-white">
      <a
        href="#contenu"
        className={`sr-only rounded bg-white px-3 py-2 font-semibold text-sarcelle-profonde focus:not-sr-only focus:absolute focus:top-2 focus:left-2 ${FOCUS}`}
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-10 border-b border-bordure bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <Link to="/" className={`rounded ${FOCUS}`}>
            <Logo className="h-9 w-auto" libelle="Plumbly, accueil" />
          </Link>
          <nav aria-label="Sections de la page" className="hidden gap-5 md:flex">
            <a href="#fonctionnalites" className={LIEN_DE_NAVIGATION}>
              Fonctionnalités
            </a>
            <a href="#pour-qui" className={LIEN_DE_NAVIGATION}>
              Pour qui
            </a>
            <a href="#fonctionnement" className={LIEN_DE_NAVIGATION}>
              Fonctionnement
            </a>
          </nav>
          <Link to="/connexion" className={`${BOUTON_PRINCIPAL} h-9 px-4 text-sm`}>
            Se connecter
          </Link>
        </div>
      </header>

      <main id="contenu">
        <section aria-labelledby="titre-vitrine" className="bg-fond">
          <div className={`${SECTION} space-y-12`}>
            <div className="mx-auto max-w-3xl space-y-6 text-center">
              <p className="inline-flex rounded border border-bordure bg-white px-3 py-1 text-sm text-gris-texte">
                Interventions et tournées des entreprises de plomberie · France et Réunion
              </p>
              <h1
                id="titre-vitrine"
                className="text-3xl leading-tight font-bold text-anthracite md:text-4xl"
              >
                Organisez vos tournées, suivez vos interventions, gardez une trace claire de chaque
                chantier.
              </h1>
              <p className="text-lg text-gris-texte">
                Plumbly simplifie l’organisation quotidienne : le planning d’équipe sur ordinateur
                pour le coordinateur, la tournée et le compte rendu sur téléphone pour le
                technicien.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/connexion" className={BOUTON_PRINCIPAL}>
                  Se connecter
                  <Icone nom="fleche" />
                </Link>
                <a href="#fonctionnement" className={BOUTON_SECONDAIRE}>
                  Voir le fonctionnement
                </a>
              </div>
            </div>
            <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 md:flex-row md:items-end">
              <div className="w-full min-w-0 flex-1 overflow-x-auto">
                <div className="min-w-[36rem]">
                  <ApercuPlanning />
                </div>
              </div>
              <div className="shrink-0 self-center">
                <ApercuTournee />
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="titre-constat" className={SECTION}>
          <p className={SURTITRE}>Constat sur le terrain</p>
          <h2 id="titre-constat" className="mt-2 text-2xl font-bold md:text-3xl">
            Vos interventions méritent un suivi clair.
          </h2>
          <p className="mt-3 max-w-3xl text-gris-texte">
            Dans beaucoup d’entreprises de plomberie, les informations sont dispersées entre appels
            téléphoniques, messages, feuilles volantes et tableurs difficiles à tenir à jour.
          </p>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {CONSTATS.map((constat) => (
              <li key={constat.titre} className={CARTE}>
                <Icone nom={constat.icone} className="size-6 text-chantier" />
                <h3 className="mt-3 text-lg font-semibold">{constat.titre}</h3>
                <p className="mt-1 text-sm text-gris-texte">{constat.texte}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="fonctionnement" aria-labelledby="titre-fonctionnement" className="bg-fond">
          <div className={SECTION}>
            <p className={SURTITRE}>La réponse Plumbly</p>
            <h2 id="titre-fonctionnement" className="mt-2 text-2xl font-bold md:text-3xl">
              Plumbly centralise l’organisation de vos interventions.
            </h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {ETAPES.map((etape, rang) => (
                <li key={etape.titre} className={CARTE}>
                  <span className="font-titre text-2xl font-bold text-sarcelle-profonde">
                    {String(rang + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold">{etape.titre}</h3>
                  <p className="mt-1 text-sm text-gris-texte">{etape.texte}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pour-qui" aria-labelledby="titre-pour-qui" className={SECTION}>
          <p className={SURTITRE}>Deux interfaces</p>
          <h2 id="titre-pour-qui" className="mt-2 text-2xl font-bold md:text-3xl">
            Le bureau et le terrain, chacun avec son outil.
          </h2>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <article className={`${CARTE} space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xl font-semibold">
                  <Icone nom="ordinateur" className="size-6 text-sarcelle" />
                  Coordinateur sur ordinateur
                </h3>
                <span className="rounded bg-sarcelle-claire px-2 py-0.5 text-xs font-semibold text-sarcelle-profonde uppercase">
                  Bureau
                </span>
              </div>
              <ListeDePoints points={POINTS_COORDINATEUR} />
              <ApercuDemandes />
            </article>
            <article className={`${CARTE} space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xl font-semibold">
                  <Icone nom="telephone" className="size-6 text-chantier" />
                  Technicien sur téléphone
                </h3>
                <span className="rounded bg-chantier-clair px-2 py-0.5 text-xs font-semibold text-chantier uppercase">
                  Terrain
                </span>
              </div>
              <ListeDePoints points={POINTS_TECHNICIEN} />
              <ApercuCompteRendu />
            </article>
          </div>
        </section>

        <section id="fonctionnalites" aria-labelledby="titre-fonctionnalites" className="bg-fond">
          <div className={SECTION}>
            <p className={SURTITRE}>Fonctionnalités</p>
            <h2 id="titre-fonctionnalites" className="mt-2 text-2xl font-bold md:text-3xl">
              L’essentiel pour piloter vos interventions.
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FONCTIONNALITES.map((fonctionnalite) => (
                <li key={fonctionnalite.titre} className={CARTE}>
                  <Icone nom={fonctionnalite.icone} className="size-6 text-sarcelle" />
                  <h3 className="mt-3 text-lg font-semibold">{fonctionnalite.titre}</h3>
                  <p className="mt-1 text-sm text-gris-texte">{fonctionnalite.texte}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="titre-benefices" className={SECTION}>
          <p className={SURTITRE}>Bénéfices</p>
          <h2 id="titre-benefices" className="mt-2 text-2xl font-bold md:text-3xl">
            Gagnez en visibilité, sans complexifier votre organisation.
          </h2>
          <ul className="mt-8 space-y-4">
            {BENEFICES.map((benefice) => (
              <li key={benefice.titre} className={`${CARTE} flex gap-4`}>
                <Icone nom={benefice.icone} className="size-6 shrink-0 text-sarcelle" />
                <div>
                  <h3 className="text-lg font-semibold">{benefice.titre}</h3>
                  <p className="mt-1 text-sm text-gris-texte">{benefice.texte}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="titre-acces" className="bg-sarcelle-profonde text-white">
          <div className={`${SECTION} text-center`}>
            <h2 id="titre-acces" className="text-2xl font-bold md:text-3xl">
              Organisez vos tournées avec Plumbly.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl">
              Coordinateur ou technicien, connectez-vous pour retrouver votre planning ou votre
              tournée du jour.
            </p>
            <Link
              to="/connexion"
              className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded bg-white px-5 font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Accéder à mon espace
              <Icone nom="fleche" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-bordure bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-gris-texte md:px-8">
          <Logo className="h-7 w-auto" />
          <p>
            Projet de démonstration · © 2026 Plumbly ·{' '}
            <Link
              to="/confidentialite"
              className={`text-sarcelle-profonde underline underline-offset-2 hover:no-underline ${FOCUS}`}
            >
              Mentions légales et confidentialité
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
