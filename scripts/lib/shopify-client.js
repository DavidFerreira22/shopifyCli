import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const API_VERSION = "2026-10";

export async function getShopifyClient() {
  const shop = process.env.SHOPIFY_SHOP;

  if (!shop) {
    throw new Error("Falta definir SHOPIFY_SHOP no ambiente.");
  }

  const session = await prisma.session.findFirst({
    where: {
      shop,
      isOnline: false,
    },
  });

  if (!session) {
    throw new Error(`Não existe sessão offline para ${shop}.`);
  }

  if (!session.accessToken) {
    throw new Error("A sessão não tem accessToken.");
  }

  return {
    shop,

    async graphql(query, variables = {}) {
      const response = await fetch(
        `https://${shop}/admin/api/${API_VERSION}/graphql.json`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": session.accessToken,
          },
          body: JSON.stringify({ query, variables }),
        },
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          `Shopify API (${response.status}): ${JSON.stringify(json)}`,
        );
      }

      if (json.errors?.length) {
        throw new Error(
          `GraphQL: ${json.errors.map((e) => e.message).join("; ")}`,
        );
      }

      return json.data;
    },
  };
}

export async function closeDatabase() {
  await prisma.$disconnect();
}
