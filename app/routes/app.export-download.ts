import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

type JsonlItem = {
  id?: string;
  __parentId?: string;
  title?: string;
  status?: string;
  sku?: string;
  price?: string | number;
  inventoryQuantity?: number | null;
};

type Product = {
  id: string;
  title: string;
  status: string;
  variants: JsonlItem[];
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  const url = new URL(request.url);
  const operationId = url.searchParams.get("operationId");

  if (!operationId) {
    return new Response("ID da exportação em falta.", {
      status: 400,
    });
  }

  const response = await admin.graphql(
    `#graphql
      query GetBulkOperation($id: ID!) {
        bulkOperation(id: $id) {
          id
          status
          url
          errorCode
        }
      }
    `,
    {
      variables: { id: operationId },
    },
  );

  const json = await response.json();

  const operation = json.data?.bulkOperation;

  if (!operation) {
    return new Response("Operação não encontrada.", {
      status: 404,
    });
  }

  if (operation.status !== "COMPLETED" || !operation.url) {
    return new Response(
      `Exportação não concluída. Estado: ${operation.status}. Código: ${operation.errorCode ?? "nenhum"}`,
      { status: 409 },
    );
  }

  const fileResponse = await fetch(operation.url);

  if (!fileResponse.ok) {
    return new Response("Erro ao obter os dados da Shopify.", {
      status: 502,
    });
  }

  const jsonl = await fileResponse.text();

  let items: JsonlItem[];

  try {
    items = jsonl
      .split("\n")
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as JsonlItem);
  } catch {
    return new Response("Não foi possível interpretar os dados JSONL da Shopify.", {
      status: 500,
    });
  }

  const products = new Map<string, Product>();

  // Primeira passagem: guardar todos os produtos.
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

  // Segunda passagem: associar cada variante ao respetivo produto.
  for (const item of items) {
    if (item.id && item.__parentId) {
      const product = products.get(item.__parentId);

      if (product) {
        product.variants.push(item);
      }
    }
  }

  const escapeCsv = (value: unknown) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const rows: unknown[][] = [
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
    if (product.variants.length === 0) {
      rows.push([
        product.id,
        product.title,
        product.status,
        "",
        "",
        "",
        "",
      ]);
    } else {
      for (const variant of product.variants) {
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
  }

  const csv =
    "\uFEFF" +
    rows
      .map((row) => row.map(escapeCsv).join(";"))
      .join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="produtos-shopify.csv"',
      "Cache-Control": "no-store",
    },
  });
};