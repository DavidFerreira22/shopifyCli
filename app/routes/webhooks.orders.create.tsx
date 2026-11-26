
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const { topic, shop, payload } =
      await authenticate.webhook(request);

    const webhookId = request.headers.get("X-Shopify-Webhook-Id");

    if (!webhookId) {
      return new Response("Webhook ID em falta", { status: 400 });
    }

    await db.webhooksEvent.upsert({
      where: { id: webhookId },
      create: {
        id: webhookId,
        shop,
        topic,
        payload: JSON.stringify(payload),
      },
      update: {},
    });

    console.log("Encomenda recebida:", shop);

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("Erro no webhook de encomendas:", error);
    return new Response("Erro", { status: 500 });
  }
};
