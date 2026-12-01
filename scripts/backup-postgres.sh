#!/bin/bash
# ============================================================
# EER RecyclePro — PostgreSQL Backup Script
# Backup notturno con retention: 7 giornalieri + 4 settimanali + 6 mensili
# ============================================================

set -euo pipefail

# --------------------------------------------------------
# Configurazione (da environment)
# --------------------------------------------------------
BACKUP_DIR="${BACKUP_DIR:-/var/backups/eer-recyclepro}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
RETENTION_WEEKS="${RETENTION_WEEKS:-4}"
RETENTION_MONTHS="${RETENTION_MONTHS:-6}"
PG_HOST="${DB_HOST:-postgres}"
PG_PORT="${DB_PORT:-5432}"
PG_USER="${DB_USER:-eer_user}"
PG_DB="${DB_NAME:-eer_recyclepro}"
PG_PASSWORD="${DB_PASSWORD:-}"
ENCRYPT="${ENCRYPT:-false}"
ENCRYPTION_KEY="${ENCRYPTION_KEY:-}"
OFFSITE_BUCKET="${OFFSITE_BUCKET:-}"  # S3/GCS bucket per copia off-site

# --------------------------------------------------------
# Setup
# --------------------------------------------------------
mkdir -p "$BACKUP_DIR"

DATE=$(date +%Y%m%d_%H%M%S)
DAY_OF_WEEK=$(date +%u)       # 1=Monday ... 7=Sunday
DAY_OF_MONTH=$(date +%d)

# Determina il tipo di backup
if [ "$DAY_OF_MONTH" = "01" ]; then
    BACKUP_TYPE="monthly"
elif [ "$DAY_OF_WEEK" = "7" ]; then
    BACKUP_TYPE="weekly"
else
    BACKUP_TYPE="daily"
fi

BACKUP_FILE="${BACKUP_DIR}/eer_backup_${BACKUP_TYPE}_${DATE}.sql.gz"

echo "📦 EER RecyclePro — PostgreSQL Backup"
echo "   Tipo: $BACKUP_TYPE"
echo "   File: $BACKUP_FILE"

# --------------------------------------------------------
# Esegui pg_dump
# --------------------------------------------------------
export PGPASSWORD="$PG_PASSWORD"
pg_dump -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -d "$PG_DB" \
  --no-owner --no-privileges --clean --if-exists \
  | gzip > "$BACKUP_FILE"
unset PGPASSWORD

if [ ! -f "$BACKUP_FILE" ]; then
    echo "❌ Backup fallito: file non creato"
    exit 1
fi

BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "✅ Backup completato: $BACKUP_SIZE"

# --------------------------------------------------------
# Cifratura (opzionale)
# --------------------------------------------------------
if [ "$ENCRYPT" = "true" ] && [ -n "$ENCRYPTION_KEY" ]; then
    ENCRYPTED_FILE="${BACKUP_FILE}.enc"
    openssl enc -aes-256-cbc -salt -pbkdf2 \
        -in "$BACKUP_FILE" -out "$ENCRYPTED_FILE" \
        -pass "pass:${ENCRYPTION_KEY}"
    rm "$BACKUP_FILE"
    BACKUP_FILE="$ENCRYPTED_FILE"
    echo "🔒 Backup cifrato"
fi

# --------------------------------------------------------
# Copia off-site (S3/GCS)
# --------------------------------------------------------
if [ -n "$OFFSITE_BUCKET" ]; then
    aws s3 cp "$BACKUP_FILE" "s3://${OFFSITE_BUCKET}/backups/" 2>/dev/null && \
        echo "☁️  Copia off-site completata" || \
        echo "⚠️  Copia off-site fallita (continua)"
fi

# --------------------------------------------------------
# Cleanup retention
# --------------------------------------------------------

# Daily: keep last 7 days
find "$BACKUP_DIR" -name "eer_backup_daily_*" -mtime +${RETENTION_DAYS} -delete 2>/dev/null || true

# Weekly: keep last 4 weeks (28 days)
find "$BACKUP_DIR" -name "eer_backup_weekly_*" -mtime +$((RETENTION_WEEKS * 7)) -delete 2>/dev/null || true

# Monthly: keep last 6 months (~180 days)
find "$BACKUP_DIR" -name "eer_backup_monthly_*" -mtime +$((RETENTION_MONTHS * 30)) -delete 2>/dev/null || true

# --------------------------------------------------------
# Log esito
# --------------------------------------------------------
echo "📋 Retention:"
echo "   Daily:     ultimi $RETENTION_DAYS giorni"
echo "   Weekly:    ultime $RETENTION_WEEKS settimane"
echo "   Monthly:   ultimi $RETENTION_MONTHS mesi"

# Scrivi log
echo "$(date -Iseconds) backup type=$BACKUP_TYPE file=$BACKUP_FILE size=$BACKUP_SIZE status=OK" \
    >> "${BACKUP_DIR}/backup.log"

echo "✅ Backup completato con successo"
