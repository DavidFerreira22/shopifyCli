#!/bin/bash
set -e
cd "$(dirname "$0")/.."
shopify app execute \
  --store test-8mdwgj6q.myshopify.com \
  --version 2026-10 \
  --query-file scripts/orders-list.graphql
