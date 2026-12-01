-- Jeu de volume pour les mesures de performance (docs/eco-conception.md), base de développement
-- uniquement : 3 ans d'activité d'une entreprise de 12 techniciens, 3 000 clients, environ
-- 70 000 interventions. À lancer sur une base vide et migrée, jamais sur des données réelles :
--   docker compose exec -T db psql -U <utilisateur> -d <base> < docs/mesures/volume-de-mesure.sql
-- Les comptes créés n'ont pas de mot de passe utilisable (hash factice) : ils ne servent qu'aux mesures.
SET TimeZone = 'UTC';
SELECT setseed(0.42);
INSERT INTO utilisateur (email, mot_de_passe_hash, nom, prenom, role, maj_le)
SELECT 'u'||g||'@exemple.test', 'x', 'Nom'||g, 'Prenom'||g, CASE WHEN g<=2 THEN 'GESTIONNAIRE' ELSE 'TECHNICIEN' END::role_utilisateur, now()
FROM generate_series(1,14) g;
INSERT INTO technicien (telephone, couleur_planning, id_utilisateur)
SELECT '0692000000', '#0F766E', id_utilisateur FROM utilisateur WHERE role='TECHNICIEN';
INSERT INTO type_intervention (libelle, duree_defaut_min)
SELECT 'Type '||g, 30+g*15 FROM generate_series(1,8) g;
INSERT INTO client (type_client, nom_client, prenom_client, telephone, maj_le)
SELECT 'PARTICULIER', (ARRAY['Hoarau','Payet','Grondin','Rivière','Fontaine','Técher','Lebon','Hélène'])[1+g%8]||g, 'P'||g, '0262'||lpad(g::text,6,'0'), now()
FROM generate_series(1,3000) g;
INSERT INTO adresse (rue, code_postal, ville, id_client)
SELECT g||' rue des Flamboyants', '97400', (ARRAY['Saint-Denis','Saint-Pierre','Le Port','Saint-Paul'])[1+g%4], 1+(g%3000) FROM generate_series(1,4000) g;
-- 3 ans de jours ouvrés, une tournée par technicien et par jour.
INSERT INTO tournee (date_tournee, id_technicien, id_createur)
SELECT d::date, t.id_technicien, 1
FROM generate_series(date '2023-12-01', date '2026-11-30', interval '1 day') d, technicien t
WHERE extract(isodow FROM d) < 7;
-- 6 interventions par tournée.
INSERT INTO intervention (description, urgence, statut, duree_estimee_min, debut_prevu, ordre_tournee,
  demarree_le, terminee_le, cree_le, maj_le, id_adresse, id_type_intervention, id_createur, id_tournee)
SELECT 'Fuite sous évier n°'||tr.id_tournee||'-'||r,
  (ARRAY['NORMALE','PRIORITAIRE','URGENTE'])[1+(tr.id_tournee+r)%3]::urgence,
  CASE WHEN tr.date_tournee < date '2026-11-26' THEN 'TERMINEE' ELSE 'PLANIFIEE' END::statut_intervention,
  60, (tr.date_tournee + time '04:00' + (r-1)*interval '75 minutes') AT TIME ZONE 'UTC', r,
  CASE WHEN tr.date_tournee < date '2026-11-26' THEN (tr.date_tournee + time '04:00' + (r-1)*interval '75 minutes') AT TIME ZONE 'UTC' END,
  CASE WHEN tr.date_tournee < date '2026-11-26' THEN (tr.date_tournee + time '04:00' + (r-1)*interval '75 minutes' + (40+random()*50)*interval '1 minute') AT TIME ZONE 'UTC' END,
  now(), now(), 1+floor(random()*4000)::int, 1+(r%8), 1, tr.id_tournee
FROM tournee tr, generate_series(1,6) r;
-- Stock à planifier et annulées.
INSERT INTO intervention (description, urgence, statut, duree_estimee_min, motif_annulation, maj_le, id_adresse, id_type_intervention, id_createur)
SELECT 'Demande '||g, 'NORMALE', CASE WHEN g%5=0 THEN 'ANNULEE' ELSE 'A_PLANIFIER' END::statut_intervention, 60,
  CASE WHEN g%5=0 THEN 'Client absent' END, now(), 1+g%4000, 1+g%8, 1 FROM generate_series(1,2000) g;
ANALYZE;
SELECT (SELECT count(*) FROM client) clients, (SELECT count(*) FROM tournee) tournees, (SELECT count(*) FROM intervention) interventions,
  pg_size_pretty(pg_total_relation_size('intervention')) taille_intervention;
