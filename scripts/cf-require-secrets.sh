#!/usr/bin/env bash
# Skončí chybou se jmény chybějících GitHub secrets. Hodnoty nevypisuje.
set -euo pipefail

missing=()
for name in CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID SUPABASE_URL SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY XAI_API_KEY; do
  value="${!name-}"
  if [ -z "${value//[[:space:]]/}" ]; then
    missing+=("$name")
  fi
done

if [ "${#missing[@]}" -gt 0 ]; then
  echo "Chybí GitHub secret: ${missing[*]}" >&2
  exit 1
fi
