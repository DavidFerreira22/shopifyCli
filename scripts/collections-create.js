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
    const title = getArg("title");

    if (!title?.trim()) {
      throw new Error(
        'Utilização: npm run collections:create -- --title "Nova coleção"',
      );
    }

    const client = await getShopifyClient();

    const mutation = `
      mutation CreateCollection($input: CollectionInput!) {
        collectionCreate(input: $input) {
          collection {
            id
            title
            handle
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const data = await client.graphql(mutation, {
      input: {
        title: title.trim(),
      },
    });

    const result = data.collectionCreate;

    if (result.userErrors.length) {
      throw new Error(
        result.userErrors.map((e) => e.message).join("; "),
      );
    }

    console.log("Coleção criada:");
    console.log(result.collection);
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => {
  console.error("Erro ao criar coleção:", error.message);
  process.exitCode = 1;
});
