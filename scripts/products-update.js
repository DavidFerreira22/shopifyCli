import {
  getShopifyClient,
  closeDatabase,
} from "./lib/shopify-client.js";

function getArg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? null : process.argv[index + 1];
}

async function main() {
  try {
    const id = getArg("id");
    const title = getArg("title");

    if (!id || !title?.trim()) {
      throw new Error(
        'Utilização: npm run products:update -- --id "PRODUCT_ID" --title "Novo título"',
      );
    }

    const client = await getShopifyClient();

    const mutation = `
      mutation UpdateProduct($product: ProductUpdateInput!) {
        productUpdate(product: $product) {
          product {
            id
            title
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const data = await client.graphql(mutation, {
      product: {
        id,
        title: title.trim(),
      },
    });

    const result = data.productUpdate;

    if (result.userErrors.length) {
      throw new Error(
        result.userErrors.map((e) => e.message).join("; "),
      );
    }

    console.log("Produto atualizado:");
    console.log(result.product);
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => {
  console.error("Erro:", error.message);
  process.exitCode = 1;
});
