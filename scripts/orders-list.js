import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  try {
    const shop = process.env.SHOPIFY_SHOP;

    if (!shop) {
      throw new Error("Falta definir SHOPIFY_SHOP no .env.");
    }

    const orders = await prisma.webhooksEvent.findMany({
      where: {
        shop,
        topic: {
          in: ["ORDERS_CREATE", "orders/create"],
        },
      },
      orderBy: {
        receivedAt: "desc",
      },
      take: 20,
    });

    console.log(`\nÚltimas ${orders.length} encomendas:\n`);

    for (const order of orders) {
      const payload = JSON.parse(order.payload);

      const customer =
        [
          payload.customer?.first_name,
          payload.customer?.last_name,
        ]
          .filter(Boolean)
          .join(" ") || "Cliente não identificado";

      console.log({
        order: payload.name || `Encomenda ${payload.id}`,
        customer,
        email:
          payload.email ||
          payload.customer?.email ||
          "Não disponível",
        total: payload.total_price
          ? `${payload.total_price} ${payload.currency || ""}`
          : "Não disponível",
        payment: payload.financial_status || "Não indicado",
        date: payload.created_at || order.receivedAt,
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Erro ao consultar encomendas:", error.message);
  process.exitCode = 1;
});
