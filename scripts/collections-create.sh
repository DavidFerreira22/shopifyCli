#!/bin/bash
set -e
cd "$(dirname "$0")/.."

read -p "Nome da coleção: " COLLECTION_TITLE
read -p "Descrição da coleção (opcional): " COLLECTION_DESCRIPTION

if [[ -z "$COLLECTION_TITLE" ]]; then
  echo "Erro: o nome da coleção é obrigatório."
  exit 1
fi

export COLLECTION_TITLE COLLECTION_DESCRIPTION

python3 - <<'PY'
import json, os

collection = {"title": os.environ["COLLECTION_TITLE"]}

if os.environ["COLLECTION_DESCRIPTION"]:
    collection["descriptionHtml"] = os.environ["COLLECTION_DESCRIPTION"]

with open("scripts/collections-create.json", "w") as f:
    json.dump({"collection": collection}, f)
PY

shopify app execute \
  --store test-8mdwgj6q.myshopify.com \
  --version 2026-10 \
  --query-file scripts/collections-create.graphql \
  --variable-file scripts/collections-create.json
