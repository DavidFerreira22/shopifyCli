#!/bin/bash
set -e
cd "$(dirname "$0")/.."

shopify app bulk execute \
  --store test-8mdwgj6q.myshopify.com \
  --version 2026-10 \
  --query-file scripts/products-export.graphql \
  --watch \
  --output-file scripts/products-export.jsonl

echo "Exportação concluída: scripts/products-export.jsonl"
