import { useFetcher, useLoaderData } from "react-router";
import type {
  ActionFunctionArgs,
  LoaderFunctionArgs,
} from "react-router";
import { redirect } from "react-router";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const operationId = url.searchParams.get("operationId");

  if (!operationId) {
    return { operation: null };
  }

  const response = await admin.graphql(
    `#graphql
      query GetBulkOperation($id: ID!) {
        bulkOperation(id: $id) {
          id
          status
          errorCode
          objectCount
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
    throw new Response("Operação não encontrada.", { status: 404 });
  }

  return {
    operation: {
      id: operation.id,
      status: operation.status,
      errorCode: operation.errorCode,
      objectCount: operation.objectCount,
    },
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  const bulkQuery = `{
    products {
      edges {
        node {
          id
          title
          status
          variants {
            edges {
              node {
                id
                sku
                price
                inventoryQuantity
              }
            }
          }
        }
      }
    }
  }`;

  const response = await admin.graphql(
    `#graphql
      mutation RunProductExport($query: String!) {
        bulkOperationRunQuery(query: $query) {
          bulkOperation {
            id
            status
          }
          userErrors {
            field
            message
          }
        }
      }
    `,
    {
      variables: { query: bulkQuery },
    },
  );

  const json = await response.json();


  const result = json.data?.bulkOperationRunQuery;

  if (result?.userErrors?.length) {
    return {
      error: result.userErrors
        .map((item: { message: string }) => item.message)
        .join(" | "),
    };
  }

  const operationId = result?.bulkOperation?.id;

  if (!operationId) {
    return {
      error: "A Shopify não devolveu o ID da exportação.",
    };
  }

  return redirect(
    `/app/export-products?operationId=${encodeURIComponent(operationId)}`,
  );
};

export default function ProductExportPage() {
  const { operation } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();

  const isSubmitting = fetcher.state !== "idle";

  const error =
    fetcher.data && "error" in fetcher.data
      ? fetcher.data.error
      : null;

  const isRunning =
    operation?.status === "CREATED" ||
    operation?.status === "RUNNING";

  return (
    <s-page heading="Exportar produtos">
      <s-section heading="Exportação completa">
        <s-paragraph>
          Exporta os produtos da loja, incluindo variantes, SKU, preço,
          estado e stock, para um ficheiro CSV.
        </s-paragraph>

        <fetcher.Form method="post">
          <s-button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? "A iniciar..." : "Iniciar exportação"}
          </s-button>
        </fetcher.Form>

        {error && (
          <s-paragraph>
            Erro: {error}
          </s-paragraph>
        )}
      </s-section>

      <s-section heading="Estado da exportação">
        {operation ? (
          <s-stack direction="block" gap="base">
            <s-paragraph>
              Estado: {operation.status}
            </s-paragraph>

            <s-paragraph>
              Registos processados: {operation.objectCount ?? "—"}
            </s-paragraph>

            {operation.errorCode && (
              <s-paragraph>
                Código de erro: {operation.errorCode}
              </s-paragraph>
            )}

            {operation.status === "COMPLETED" && (
              <a
                href={`/app/export-download?operationId=${encodeURIComponent(operation.id)}`}
              >
                Descarregar CSV
              </a>
            )}

            {isRunning && (
              <s-button
                href={`/app/export-products?operationId=${encodeURIComponent(operation.id)}`}
                variant="secondary"
              >
                Atualizar estado
              </s-button>
            )}

            {["FAILED", "CANCELED", "EXPIRED"].includes(operation.status) && (
              <s-paragraph>
                A exportação não foi concluída. Inicia uma nova exportação.
              </s-paragraph>
            )}
          </s-stack>
        ) : (
          <s-text>
            Ainda não existe uma exportação para consultar.
          </s-text>
        )}
      </s-section>
    </s-page>
  );
}