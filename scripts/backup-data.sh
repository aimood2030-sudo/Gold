#!/usr/bin/env bash
# نسخة احتياطية من مجلد البيانات (سجل الأسعار + اشتراكات التنبيهات + مفاتيح VAPID).
# الاستخدام: DATA_DIR=./data BACKUP_DIR=./backups ./scripts/backup-data.sh
# يمكن جدولته في cron: 0 3 * * * cd /srv/gold && ./scripts/backup-data.sh
set -euo pipefail

DATA_DIR="${DATA_DIR:-./data}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP="${KEEP:-14}"

if [ ! -d "$DATA_DIR" ]; then
  echo "مجلد البيانات غير موجود: $DATA_DIR" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="$BACKUP_DIR/gold-data-$stamp.tar.gz"

tar -czf "$target" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")"
chmod 600 "$target"

# حذف الأقدم والاحتفاظ بآخر KEEP نسخة
count=0
while IFS= read -r old; do
  count=$((count + 1))
  if [ "$count" -gt "$KEEP" ]; then rm -f "$old"; fi
done < <(ls -1t "$BACKUP_DIR"/gold-data-*.tar.gz 2>/dev/null || true)

echo "تم إنشاء النسخة: $target ($(du -h "$target" | cut -f1))"
