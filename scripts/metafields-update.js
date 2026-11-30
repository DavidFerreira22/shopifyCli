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
    const value = getArg("value");

    if (!id || value === null) {
      throw new Error(
        'Utilização: npm run metafields:update -- --id "PRODUCT_ID" --value "Mensagem promocional"',
      );
    }

    const client = await getShopifyClient();

    const mutation = `
      mutation UpdateMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            namespace
            key
            value
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const data = await client.graphql(mutation, {
      metafields: [
        {
          ownerId: id,
          namespace: "custom",
          key: "promotion_message",
          type: "single_line_text_field",
          value,
        },
      ],
    });

    const result = data.metafieldsSet;

    if (result.userErrors.length) {
      throw new Error(
        result.userErrors.map((e) => e.message).join("; "),
      );
    }

    console.log("Metafield atualizado:");
    console.log(result.metafields);
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => {
  console.error("Erro:", error.message);
  process.exitCode = 1;
});
