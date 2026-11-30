import {
  getShopifyClient,
  closeDatabase,
} from "./lib/shopify-client.js";

import { writeFile } from "node:fs/promises";

const BULK_QUERY = `
{
  products {
    edges {
      node {
        id
        title
        status
        variants {
          edges {
            node {
              id
              sku
              price
              inventoryQuantity
            }
          }
        }
      }
    }
  }
}
`;

const START_MUTATION = `
  mutation RunProductExport($query: String!) {
    bulkOperationRunQuery(query: $query) {
      bulkOperation {
        id
        status
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const STATUS_QUERY = `
  query GetBulkOperation($id: ID!) {
    bulkOperation(id: $id) {
      id
      status
      url
      errorCode
    }
  }
`;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const escapeCsv = (value) =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;

async function main() {
  try {
    const client = await getShopifyClient();

    console.log("A iniciar exportação...");

    const start = await client.graphql(START_MUTATION, {
      query: BULK_QUERY,
    });

    const result = start.bulkOperationRunQuery;

    if (result.userErrors.length) {
      throw new Error(
        result.userErrors.map((e) => e.message).join("; "),
      );
    }

    const operationId = result.bulkOperation?.id;

    if (!operationId) {
      throw new Error("Não foi possível iniciar a exportação.");
    }

    console.log("Operação iniciada:", operationId);

    let operation;

    while (true) {
      await sleep(3000);

      const data = await client.graphql(STATUS_QUERY, {
        id: operationId,
      });

      operation = data.bulkOperation;

      if (!operation) {
        throw new Error("Operação não encontrada.");
      }

      console.log("Estado:", operation.status);

      if (
        ["COMPLETED", "FAILED", "CANCELED", "EXPIRED"].includes(
          operation.status,
        )
      ) {
        break;
      }
    }

    if (operation.status !== "COMPLETED" || !operation.url) {
      throw new Error(
        `Exportação falhou. Estado: ${operation.status}. Código: ${operation.errorCode ?? "nenhum"}`,
      );
    }

    const response = await fetch(operation.url);

    if (!response.ok) {
      throw new Error("Erro ao descarregar o ficheiro JSONL.");
    }

    const jsonl = await response.text();

    const items = jsonl
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));

    const products = new Map();

    for (const item of items) {
      if (item.id && !item.__parentId) {
        products.set(item.id, {
          id: item.id,
          title: item.title ?? "",
          status: item.status ?? "",
          variants: [],
        });
      }
    }

    for (const item of items) {
      if (item.id && item.__parentId) {
        const product = products.get(item.__parentId);

        if (product) {
          product.variants.push(item);
        }
      }
    }

    const rows = [
      [
        "Product ID",
        "Title",
        "Status",
        "Variant ID",
        "SKU",
        "Price",
        "Stock",
      ],
    ];

    for (const product of products.values()) {
      const variants = product.variants.length
        ? product.variants
        : [{}];

      for (const variant of variants) {
        rows.push([
          product.id,
          product.title,
          product.status,
          variant.id ?? "",
          variant.sku ?? "",
          variant.price ?? "",
          variant.inventoryQuantity ?? "",
        ]);
      }
    }

    const csv =
      "\uFEFF" +
      rows
        .map((row) => row.map(escapeCsv).join(";"))
        .join("\r\n");

    await writeFile("produtos-shopify.csv", csv, "utf8");

    console.log("Exportação concluída!");
    console.log("Ficheiro: produtos-shopify.csv");
    console.log("Produtos:", products.size);
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => {
  console.error("Erro na exportação:", error.message);
  process.exitCode = 1;
});
