#!/bin/bash
set -e
cd "$(dirname "$0")/.."

read -p "ID do produto: " PRODUCT_ID
read -p "Novo título: " PRODUCT_TITLE

if [[ -z "$PRODUCT_ID" || -z "$PRODUCT_TITLE" ]]; then
  echo "Erro: ID e título são obrigatórios."
  exit 1
fi

if [[ "$PRODUCT_ID" != gid://shopify/Product/* ]]; then
  PRODUCT_ID="gid://shopify/Product/$PRODUCT_ID"
fi

export PRODUCT_ID PRODUCT_TITLE

python3 - <<'PY'
import json, os
with open("scripts/products-update.json", "w") as f:
    json.dump({
        "product": {
            "id": os.environ["PRODUCT_ID"],
            "title": os.environ["PRODUCT_TITLE"]
        }
    }, f)
PY

shopify app execute \
  --store test-8mdwgj6q.myshopify.com \
  --version 2026-10 \
  --query-file scripts/products-update.graphql \
  --variable-file scripts/products-update.json
