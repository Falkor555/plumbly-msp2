import { type ReactNode, type Ref, useId } from 'react';
import type { Adresse } from '../api/types';
import { dateMetier } from '../commun/dates';
import { type ActionsDeLaFiche, BoutonDeLaFiche, Section } from '../commun/ElementsDeLaFiche';
import { LienItineraire } from '../commun/LiensContact';
import type { ActionFiche } from './FenetreDeLaFiche';
import { separerAdresses } from './presentation';

interface Props {
  adresses: Adresse[];
  /** Absentes pour un client archivé : ses adresses ne se modifient plus (RG22). */
  actions?: ActionsDeLaFiche<ActionFiche>;
  /** Titre de la section, cible du focus après l'archivage d'une adresse. */
  refTitre: Ref<HTMLHeadingElement>;
}

/**
 * Adresses d'intervention du client (US09, US10). Les adresses archivées restent visibles à part :
 * l'historique peut encore les citer (RG22).
 */
export function SectionAdresses({ adresses, actions, refTitre }: Props) {
  const { enService, archivees } = separerAdresses(adresses);
  return (
    <Section
      titre="Adresses"
      refTitre={refTitre}
      action={
        actions && (
          <BoutonDeLaFiche actions={actions} action={{ nom: 'ajout-adresse' }}>
            Ajouter une adresse
          </BoutonDeLaFiche>
        )
      }
    >
      <div className="space-y-4 px-4 py-4">
        <ListeAdresses
          titre="En service"
          adresses={enService}
          actions={actions}
          derniereEnService={enService.length <= 1}
          avecItineraire
        />
        {archivees.length > 0 && <ListeAdresses titre="Archivées" adresses={archivees} />}
      </div>
    </Section>
  );
}

interface PropsListe {
  titre: string;
  adresses: Adresse[];
  actions?: ActionsDeLaFiche<ActionFiche>;
  /** RG21 : il ne reste qu'une adresse en service, qui ne peut donc pas être archivée. */
  derniereEnService?: boolean;
  /** #49 : réservé aux adresses en service, on ne se rend plus à une adresse archivée. */
  avecItineraire?: boolean;
}

function ListeAdresses({
  titre,
  adresses,
  actions,
  derniereEnService = false,
  avecItineraire = false,
}: PropsListe) {
  const idTitre = useId();
  return (
    <div>
      <h3 id={idTitre} className="text-sm font-semibold">
        {titre} ({adresses.length})
      </h3>
      {adresses.length === 0 ? (
        <p className="mt-2 text-sm text-gris-texte">Aucune adresse en service.</p>
      ) : (
        <ul aria-labelledby={idTitre} className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {adresses.map((adresse) => (
            <CarteAdresse key={adresse.id} adresse={adresse} avecItineraire={avecItineraire}>
              {actions && (
                <ActionsDeLAdresse
                  adresse={adresse}
                  actions={actions}
                  derniereEnService={derniereEnService}
                />
              )}
            </CarteAdresse>
          ))}
        </ul>
      )}
    </div>
  );
}

interface PropsCarte {
  adresse: Adresse;
  /** Indépendant des actions : l'itinéraire ne modifie rien, un client archivé le garde (RG22). */
  avecItineraire: boolean;
  children?: ReactNode;
}

function CarteAdresse({ adresse, avecItineraire, children }: PropsCarte) {
  return (
    <li className="rounded border border-bordure px-3 py-2 text-sm">
      <p className="font-semibold">{adresse.rue}</p>
      {adresse.complement && <p>{adresse.complement}</p>}
      <p>
        {adresse.codePostal} {adresse.ville}
      </p>
      {adresse.infosAcces && <p className="mt-1 text-gris-texte">Accès : {adresse.infosAcces}</p>}
      {adresse.archive && adresse.archiveLe && (
        <p className="mt-1 text-gris-texte">Archivée le {dateMetier(adresse.archiveLe)}</p>
      )}
      {avecItineraire && (
        <p className="mt-2">
          <LienItineraire adresse={adresse} />
        </p>
      )}
      {children}
    </li>
  );
}

interface PropsActionsAdresse {
  adresse: Adresse;
  actions: ActionsDeLaFiche<ActionFiche>;
  derniereEnService: boolean;
}

/**
 * « Corriger » et « Archiver », nommés avec la rue pour les distinguer d'une carte à l'autre. Sur
 * la dernière adresse en service, « Archiver » reste focalisable mais inactif : son explication est
 * ainsi lue au clavier, au lieu d'un refus de l'API après coup (RG21).
 */
function ActionsDeLAdresse({ adresse, actions, derniereEnService }: PropsActionsAdresse) {
  const idExplication = useId();
  // Deux espaces : l'ordinaire, hors du span, pour le nom accessible calculé ; l'insécable, dans le
  // span, pour le texte lu par NVDA, qui retire l'ordinaire en fin de ligne et lisait
  // « Corrigerl’adresse » (audit au lecteur d'écran du 7/12, RGAA 6.1).
  const precision = (
    <>
      {' '}
      <span className="sr-only">&nbsp;l’adresse {adresse.rue}</span>
    </>
  );
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <BoutonDeLaFiche actions={actions} action={{ nom: 'correction-adresse', adresse }}>
          Corriger{precision}
        </BoutonDeLaFiche>
        <BoutonDeLaFiche
          actions={actions}
          action={{ nom: 'archivage-adresse', adresse }}
          destructif
          inactif={derniereEnService}
          idExplication={derniereEnService ? idExplication : undefined}
        >
          Archiver{precision}
        </BoutonDeLaFiche>
      </div>
      {derniereEnService && (
        <p id={idExplication} className="mt-1 text-xs text-gris-texte">
          Dernière adresse en service : ajoutez-en une autre avant de l’archiver.
        </p>
      )}
    </div>
  );
}
