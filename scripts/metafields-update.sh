#!/bin/bash
set -e
cd "$(dirname "$0")/.."

read -p "ID do produto: " PRODUCT_ID
read -p "Mensagem promocional: " PROMOTION_MESSAGE

if [[ -z "$PRODUCT_ID" || -z "$PROMOTION_MESSAGE" ]]; then
  echo "Erro: ID e mensagem são obrigatórios."
  exit 1
fi

if [[ "$PRODUCT_ID" != gid://shopify/Product/* ]]; then
  PRODUCT_ID="gid://shopify/Product/$PRODUCT_ID"
fi

export PRODUCT_ID PROMOTION_MESSAGE

python3 - <<'PY'
import json, os
with open("scripts/metafields-update.json", "w") as f:
    json.dump({
        "metafields": [{
            "ownerId": os.environ["PRODUCT_ID"],
            "namespace": "custom",
            "key": "promotion_message",
            "type": "single_line_text_field",
            "value": os.environ["PROMOTION_MESSAGE"]
        }]
    }, f)
PY

shopify app execute \
  --store test-8mdwgj6q.myshopify.com \
  --version 2026-10 \
  --query-file scripts/metafields-update.graphql \
  --variable-file scripts/metafields-update.json
