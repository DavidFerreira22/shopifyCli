
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  const orders = await db.webhooksEvent.findMany({
    where: {
      shop: session.shop,
      topic: {
        in: ["ORDERS_CREATE", "orders/create"],
      },
    },
    orderBy: {
      receivedAt: "desc",
    },
    take: 20,
  });

  return {
    orders: orders.map((order) => {
      const payload = JSON.parse(order.payload);

      return {
        id: order.id,
        name: payload.name || `Encomenda ${payload.id}`,
        customer:
          [payload.customer?.first_name, payload.customer?.last_name]
            .filter(Boolean)
            .join(" ") || "Cliente não identificado",
        email: payload.email || payload.customer?.email || "Não disponível",
        total: payload.total_price
          ? `${payload.total_price} ${payload.currency || ""}`
          : "Não disponível",
        financialStatus:
          payload.financial_status || "Não indicado",
        createdAt: payload.created_at || order.receivedAt.toISOString(),
        receivedAt: order.receivedAt.toISOString(),
      };
    }),
  };
};

export default function OrdersPage() {
  const { orders } = useLoaderData<typeof loader>();

  return (
    <s-page heading="Gestão de encomendas">
      <s-section heading="Resumo">
        <s-grid gridTemplateColumns="repeat(2, minmax(0, 1fr))" gap="base">
          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="secondary">Encomendas recebidas</s-text>
              <s-heading>{orders.length}</s-heading>
            </s-box>
          </s-grid-item>
          <s-grid-item>
            <s-box padding="base" borderWidth="base" borderRadius="base">
              <s-text color="secondary">Limite de consulta</s-text>
              <s-heading>20</s-heading>
            </s-box>
          </s-grid-item>
        </s-grid>
      </s-section>

      <s-section heading="Últimas 20 encomendas">
        {orders.length === 0 ? (
          <s-text>Nenhuma encomenda recebida ainda.</s-text>
        ) : (
          <s-table>
            <s-table-header-row>
              <s-table-header>Encomenda</s-table-header>
              <s-table-header>Cliente</s-table-header>
              <s-table-header>Email</s-table-header>
              <s-table-header>Total</s-table-header>
              <s-table-header>Pagamento</s-table-header>
              <s-table-header>Data</s-table-header>
            </s-table-header-row>

            <s-table-body>
              {orders.map((order) => (
                <s-table-row key={order.id}>
                  <s-table-cell>{order.name}</s-table-cell>
                  <s-table-cell>{order.customer}</s-table-cell>
                  <s-table-cell>{order.email}</s-table-cell>
                  <s-table-cell>{order.total}</s-table-cell>
                  <s-table-cell>{order.financialStatus}</s-table-cell>
                  <s-table-cell>
                    {new Date(order.createdAt).toLocaleString("pt-PT")}
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        )}
      </s-section>
    </s-page>
  );
}
