# Sauvegarde les deux bases de Plumbly : PostgreSQL (données métier) et MongoDB (journal des actions).
# Les fichiers sont écrits dans sauvegardes/<date-heure>/ (dossier non versionné).
# Prérequis : les conteneurs tournent (docker compose up).
# Usage, depuis la racine du dépôt : npm run base:sauvegarder
#
# Les commandes passées aux conteneurs ne contiennent aucun guillemet double :
# PowerShell 5.1 les transmet mal aux programmes externes.

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

# Lance une commande docker et arrête le script si elle échoue.
function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Échec de la commande : docker $args" }
}

$dossier = Join-Path 'sauvegardes' (Get-Date -Format 'yyyy-MM-dd_HH-mm-ss')
New-Item -ItemType Directory -Force $dossier | Out-Null

Write-Host 'Sauvegarde de PostgreSQL (données métier)...'
Invoke-Docker compose exec -T db sh -c 'pg_dump -U $POSTGRES_USER -d $POSTGRES_DB --format=custom --file=/tmp/plumbly.dump'
Invoke-Docker compose cp db:/tmp/plumbly.dump (Join-Path $dossier 'postgres.dump')
Invoke-Docker compose exec -T db rm /tmp/plumbly.dump

Write-Host 'Sauvegarde de MongoDB (journal des actions)...'
Invoke-Docker compose exec -T mongo sh -c 'mongodump --quiet --username=$MONGO_INITDB_ROOT_USERNAME --password=$MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase=admin --db=$MONGO_INITDB_DATABASE --gzip --archive=/tmp/journal.archive'
Invoke-Docker compose cp mongo:/tmp/journal.archive (Join-Path $dossier 'mongo.archive')
Invoke-Docker compose exec -T mongo rm /tmp/journal.archive

Write-Host "Sauvegarde terminée : $dossier" -ForegroundColor Green