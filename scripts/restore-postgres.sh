#!/bin/bash
# ============================================================
# EER RecyclePro — PostgreSQL Restore Script
# ============================================================

set -euo pipefail

# --------------------------------------------------------
# Usage
# --------------------------------------------------------
usage() {
    echo "Uso: $0 <backup-file> [--dry-run]"
    echo ""
    echo "Opzioni:"
    echo "  --dry-run    Verifica ma non esegue il restore"
    echo "  --force      Sovrascrive il database esistente senza conferma"
    echo ""
    echo "Esempio:"
    echo "  $0 /var/backups/eer-recyclepro/eer_backup_daily_20260101_120000.sql.gz"
    echo "  $0 /var/backups/eer-recyclepro/eer_backup_daily_20260101_120000.sql.gz --dry-run"
    exit 1
}

# --------------------------------------------------------
# Parse arguments
# --------------------------------------------------------
DRY_RUN=false
FORCE=false

if [ $# -lt 1 ]; then
    usage
fi

while [ $# -gt 0 ]; do
    case "$1" in
        --dry-run) DRY_RUN=true; shift ;;
        --force)   FORCE=true; shift ;;
        *)
            if [ -z "$BACKUP_FILE" ]; then
                BACKUP_FILE="$1"
            else
                echo "❌ Argomento non riconosciuto: $1"
                usage
            fi
            shift
            ;;
    esac
done

if [ -z "$BACKUP_FILE" ]; then
    echo "❌ File di backup non specificato"
    usage
fi

if [ ! -f "$BACKUP_FILE" ]; then
    echo "❌ File non trovato: $BACKUP_FILE"
    exit 1
fi

# --------------------------------------------------------
# Configurazione database
# --------------------------------------------------------
PG_HOST="${DB_HOST:-postgres}"
PG_PORT="${DB_PORT:-5432}"
PG_USER="${DB_USER:-eer_user}"
PG_DB="${DB_NAME:-eer_recyclepro}"
PG_PASSWORD="${DB_PASSWORD:-}"

echo "🔄 EER RecyclePro — PostgreSQL Restore"
echo "   File: $BACKUP_FILE"
echo "   Database: $PG_DB@$PG_HOST:$PG_PORT"
echo "   Dry run: $DRY_RUN"

# --------------------------------------------------------
# Verifica connessione
# --------------------------------------------------------
export PGPASSWORD="$PG_PASSWORD"
if ! pg_isready -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" > /dev/null 2>&1; then
    echo "⚠️  Impossibile connettersi al database $PG_DB@$PG_HOST:$PG_PORT"
    echo "   Verifica le variabili DB_HOST, DB_PORT, DB_USER, DB_PASSWORD"
    unset PGPASSWORD
    exit 1
fi

# --------------------------------------------------------
# Dry run: verifica integrità del backup
# --------------------------------------------------------
if [ "$DRY_RUN" = true ]; then
    echo ""
    echo "🔍 Verifica integrità backup..."

    # Verifica che sia un file valido (gzip o sql)
    if file "$BACKUP_FILE" | grep -q "gzip"; then
        echo "   Formato: gzip compresso"
        if ! gzip -t "$BACKUP_FILE" 2>/dev/null; then
            echo "❌ File gzip corrotto"
            unset PGPASSWORD
            exit 1
        fi
        echo "   ✅ File gzip integro"

        # Verifica che contenga SQL valido
        if ! gzip -dc "$BACKUP_FILE" | head -100 | grep -qi "CREATE\|INSERT\|BEGIN"; then
            echo "⚠️  Il file non sembra contenere SQL valido"
        else
            echo "   ✅ Contiene SQL valido"
        fi
    elif file "$BACKUP_FILE" | grep -q "ASCII\|text"; then
        echo "   Formato: SQL plaintext"
        if ! grep -qi "CREATE\|INSERT\|BEGIN" "$BACKUP_FILE"; then
            echo "⚠️  Il file non sembra contenere SQL valido"
        else
            echo "   ✅ Contiene SQL valido"
        fi
    else
        echo "❌ Formato non riconosciuto"
        unset PGPASSWORD
        exit 1
    fi

    # Mostra statistiche
    LINES=$(gzip -dc "$BACKUP_FILE" 2>/dev/null | wc -l || cat "$BACKUP_FILE" | wc -l)
    echo "   Righe SQL: $LINES"

    echo ""
    echo "✅ Verifica completata. Il backup è integro."
    unset PGPASSWORD
    exit 0
fi

# --------------------------------------------------------
# Conferma restore (se non --force)
# --------------------------------------------------------
if [ "$FORCE" != true ]; then
    echo ""
    echo "⚠️  ATTENZIONE: Questo sovrascriverà il database $PG_DB!"
    echo "   I dati attuali andranno persi."
    read -p "Continuare? [s/N] " confirm
    if [ "$confirm" != "s" ] && [ "$confirm" != "S" ]; then
        echo "❌ Restore annullato dall'utente"
        unset PGPASSWORD
        exit 1
    fi
fi

# --------------------------------------------------------
# Esegui restore
# --------------------------------------------------------
echo ""
echo "🔄 Inizio restore..."

# Determina il formato
if file "$BACKUP_FILE" | grep -q "gzip"; then
    DECOMPRESS="gzip -dc"
else
    DECOMPRESS="cat"
fi

# Restore
if ! $DECOMPRESS "$BACKUP_FILE" | psql -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" 2>&1; then
    echo "❌ Restore fallito"
    unset PGPASSWORD
    exit 1
fi

unset PGPASSWORD

# --------------------------------------------------------
# Verifica post-restore
# --------------------------------------------------------
echo ""
echo "🔍 Verifica post-restore..."

export PGPASSWORD="$PG_PASSWORD"

# Conta tabelle
TABLE_COUNT=$(psql -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" -t -c \
    "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';" 2>/dev/null | tr -d ' ')

echo "   Tabelle nel database: $TABLE_COUNT"

# Conta record per tabella
echo "   Record per tabella:"
for table in users eer_codes companies purchases recent_searches audit_log sessions subscriptions stripe_events; do
    COUNT=$(psql -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" -t -c \
        "SELECT count(*) FROM $table;" 2>/dev/null | tr -d ' ')
    echo "     - $table: $COUNT record"
done

unset PGPASSWORD

echo ""
echo "✅ Restore completato con successo!"
echo "   Controlla il database per verificare l'integrità dei dati."
