/**
 * Page réservée à l'administrateur, ouverte par un autre rôle : elle dit pourquoi, sans
 * rediriger. La vraie protection reste l'API, qui répond 403.
 */
export function AccesRefuse({ titre }: { titre: string }) {
  return (
    <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 md:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">{titre}</h1>
      <p
        role="alert"
        className="rounded border border-erreur/30 bg-erreur-fond px-4 py-3 text-sm text-erreur-texte"
      >
        Accès refusé : cette page est réservée aux administrateurs.
      </p>
    </main>
  );
}
