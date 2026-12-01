import { type ReactNode, useRef } from 'react';
import { useArriveeSurLaPage } from '../commun/useArriveeSurLaPage';

/** Cadre des pages ouvertes sans session (mot de passe oublié, US04), comme celui de la connexion. */
export function CadrePublic({ titre, children }: { titre: string; children: ReactNode }) {
  const zonePrincipale = useRef<HTMLElement>(null);
  useArriveeSurLaPage(zonePrincipale);

  return (
    <main
      ref={zonePrincipale}
      tabIndex={-1}
      className="flex min-h-dvh items-center justify-center bg-fond px-4 py-8 outline-none"
    >
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-bordure bg-white p-6 shadow-sm">
        <header className="space-y-1 text-center">
          <p className="font-titre text-2xl font-bold text-sarcelle-profonde">Plumbly</p>
          <h1 className="text-xl font-semibold">{titre}</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
