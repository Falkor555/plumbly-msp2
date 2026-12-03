# Restaure les deux bases de Plumbly depuis une sauvegarde faite par sauvegarder-base.ps1.
# ATTENTION : remplace toutes les données actuelles. L'API est arrêtée pendant la restauration.
# Usage, depuis la racine du dépôt : npm run base:restaurer -- sauvegardes\2026-12-03_10-00-00
# Ajouter -Force pour ne pas demander de confirmation.
#
# Les commandes passées aux conteneurs ne contiennent aucun guillemet double :
# PowerShell 5.1 les transmet mal aux programmes externes.

param(
    [Parameter(Mandatory = $true)][string]$Dossier,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

# Lance une commande docker et arrête le script si elle échoue.
function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Échec de la commande : docker $args" }
}

$dump = Join-Path $Dossier 'postgres.dump'
$archive = Join-Path $Dossier 'mongo.archive'
foreach ($fichier in @($dump, $archive)) {
    if (-not (Test-Path $fichier)) { throw "Fichier introuvable : $fichier" }
}

if (-not $Force) {
    Write-Host "Les données actuelles de Plumbly vont être remplacées par la sauvegarde $Dossier." -ForegroundColor Yellow
    if ((Read-Host 'Taper OUI pour continuer') -ne 'OUI') {
        Write-Host 'Restauration annulée, rien n''a été modifié.'
        exit 1
    }
}

Write-Host 'Arrêt de l''API pendant la restauration...'
Invoke-Docker compose stop backend
try {
    Write-Host 'Restauration de PostgreSQL (données métier)...'
    Invoke-Docker compose cp $dump db:/tmp/plumbly.dump
    Invoke-Docker compose exec -T db sh -c 'pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists --no-owner --single-transaction /tmp/plumbly.dump && rm /tmp/plumbly.dump'

    Write-Host 'Restauration de MongoDB (journal des actions)...'
    Invoke-Docker compose cp $archive mongo:/tmp/journal.archive
    Invoke-Docker compose exec -T mongo sh -c 'mongorestore --quiet --username=$MONGO_INITDB_ROOT_USERNAME --password=$MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase=admin --gzip --archive=/tmp/journal.archive --drop --nsInclude=$MONGO_INITDB_DATABASE.\* && rm /tmp/journal.archive'
}
finally {
    Write-Host 'Redémarrage de l''API...'
    Invoke-Docker compose start backend
}

Write-Host "Restauration terminée depuis $Dossier" -ForegroundColor Green