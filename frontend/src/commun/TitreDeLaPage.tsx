import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { titreDeLaPage } from './titreDeLaPage';

/** Met à jour le titre de l'onglet à chaque changement de route ; lu en premier par les lecteurs d'écran. */
export function TitreDeLaPage() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titreDeLaPage(pathname);
  }, [pathname]);
  return null;
}
