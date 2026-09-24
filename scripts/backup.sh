#!/usr/bin/env bash
# Nightly backup of the SQLite database and uploaded photos. Requires the sqlite3 CLI (apt install sqlite3).
set -euo pipefail
cd "$(dirname "$0")/.."
STAMP=$(date +%Y%m%d-%H%M%S)
DEST="${BACKUP_DIR:-./backups}"
mkdir -p "$DEST"
sqlite3 data/app.db ".backup '$DEST/app-$STAMP.db'"
tar -czf "$DEST/uploads-$STAMP.tar.gz" uploads
find "$DEST" -type f -mtime +14 -delete
echo "Backup written to $DEST ($STAMP)"
