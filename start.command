#!/bin/bash
                                                         
cd "$(dirname "$0")" || exit 1

if ! command -v php >/dev/null 2>&1; then
  echo
  echo " AERA needs PHP 8.1 or newer, and it was not found on this computer."
  echo " Install PHP, or upload AERA to your PHP hosting account."
  echo
  read -r -p "Press Enter to close..." _
  exit 1
fi

open "http://127.0.0.1:4317/" 2>/dev/null || xdg-open "http://127.0.0.1:4317/" 2>/dev/null || true
echo "Starting AERA with PHP. Keep this window open. Press Ctrl+C to stop."
echo
php -S 127.0.0.1:4317 router.php
status=$?
echo
read -r -p "AERA stopped. Press Enter to close..." _
exit $status
