#!/usr/bin/env bash
# Skončí chybou se jmény chybějících GitHub secrets. Hodnoty nevypisuje.
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "Zadejte jména secrets jako argumenty." >&2
  exit 1
fi

missing=()
for name in "$@"; do
  value="${!name-}"
  if [ -z "${value//[[:space:]]/}" ]; then
    missing+=("$name")
  fi
done

if [ "${#missing[@]}" -gt 0 ]; then
  echo "Chybí GitHub secret: ${missing[*]}" >&2
  exit 1
fi
