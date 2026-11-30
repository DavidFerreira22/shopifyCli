import {
  getShopifyClient,
  closeDatabase,
} from "./lib/shopify-client.js";

const LIMIT = 10;

const query = `
  query GetProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      edges {
        cursor
        node {
          id
          title
          status
          featuredImage {
            url
          }
          metafield(namespace: "custom", key: "promotion_message") {
            value
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

async function main() {
  try {
    const client = await getShopifyClient();

    let cursor = null;
    let page = 1;

    while (true) {
      const data = await client.graphql(query, {
        first: LIMIT,
        after: cursor,
      });

      const products = data.products;

      console.log(`\n--- Página ${page} ---\n`);

      for (const edge of products.edges) {
        const product = edge.node;

        console.log({
          id: product.id,
          title: product.title,
          status: product.status,
          image: product.featuredImage?.url ?? null,
          promotionMessage: product.metafield?.value ?? null,
        });
      }

      if (!products.pageInfo.hasNextPage) {
        break;
      }

      cursor = products.pageInfo.endCursor;
      page++;
    }
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => {
  console.error("Erro ao listar produtos:", error.message);
  process.exitCode = 1;
});
