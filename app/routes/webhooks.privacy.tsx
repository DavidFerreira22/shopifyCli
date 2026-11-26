
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  let webhookId: string | null = null;

  try {
    const { topic, shop } = await authenticate.webhook(request);

    webhookId = request.headers.get("X-Shopify-Webhook-Id");

    if (!webhookId) {
      return new Response("Webhook ID em falta", { status: 400 });
    }

    // Registo idempotente do evento.
    try {
      await db.webhooksEvent.create({
        data: {
          id: webhookId,
          shop,
          topic,
          payload: JSON.stringify({}),
        },
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        console.log("Webhook duplicado ignorado:", webhookId);
        return new Response(null, { status: 200 });
      }

      throw error;
    }

    console.log("Privacy webhook:", topic, shop, webhookId);

    switch (topic) {
      case "CUSTOMERS_DATA_REQUEST": {
        // A aplicação não armazena dados pessoais de clientes.
        console.log("Data request recebido:", shop);
        break;
      }

      case "CUSTOMERS_REDACT": {
        // A aplicação não armazena dados pessoais de clientes.
        // Não existem dados de clientes para eliminar.
        console.log("Customer redact recebido:", shop);
        break;
      }

      case "SHOP_REDACT": {
        // Eliminar sessões e registos de eventos associados à loja.
        await db.$transaction([
          db.session.deleteMany({
            where: { shop },
          }),
          db.webhooksEvent.deleteMany({
            where: { shop },
          }),
        ]);

        console.log("Dados da loja eliminados:", shop);
        break;
      }

      default: {
        return new Response("Webhook não suportado", {
          status: 404,
        });
      }
    }

    return new Response(null, { status: 200 });

  } catch (error) {
    console.error("Erro no webhook de privacidade:", error);

    // Se o processamento falhar, remover o registo para permitir
    // que uma nova tentativa da Shopify seja processada.
    if (webhookId) {
      try {
        await db.webhooksEvent.deleteMany({
          where: { id: webhookId },
        });
      } catch (cleanupError) {
        console.error(
          "Erro ao limpar registo do webhook:",
          cleanupError
        );
      }
    }

    return new Response("Erro ao processar webhook", {
      status: 500,
    });
  }
};
