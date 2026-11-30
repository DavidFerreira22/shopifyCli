#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

INPUT="scripts/products-export.jsonl"
OUTPUT="scripts/products-export.csv"

if [ ! -f "$INPUT" ]; then
  echo "Erro: não existe $INPUT"
  echo "Executa primeiro ./scripts/products-export.sh"
  exit 1
fi

python3 - "$INPUT" "$OUTPUT" <<'PY'
import json
import csv
import sys

input_file, output_file = sys.argv[1:3]

products = {}
variants = {}

with open(input_file, "r", encoding="utf-8") as file:
    for line in file:
        if not line.strip():
            continue

        obj = json.loads(line)

        parent_id = obj.get("__parentId")

        if parent_id:
            variants.setdefault(parent_id, []).append(obj)
        else:
            products[obj["id"]] = obj

with open(output_file, "w", newline="", encoding="utf-8-sig") as file:
    writer = csv.writer(file, delimiter=";")

    writer.writerow([
        "Product ID",
        "Title",
        "Status",
        "Variant ID",
        "SKU",
        "Price",
        "Stock"
    ])

    for product_id, product in products.items():
        product_variants = variants.get(product_id, [])

        if not product_variants:
            writer.writerow([
                product_id,
                product.get("title", ""),
                product.get("status", ""),
                "",
                "",
                "",
                ""
            ])

        for variant in product_variants:
            writer.writerow([
                product_id,
                product.get("title", ""),
                product.get("status", ""),
                variant.get("id", ""),
                variant.get("sku", ""),
                variant.get("price", ""),
                variant.get("inventoryQuantity", "")
            ])

print(f"CSV criado com sucesso: {output_file}")
print(f"Produtos exportados: {len(products)}")
print(f"Variantes exportadas: {sum(len(v) for v in variants.values())}")
PY
