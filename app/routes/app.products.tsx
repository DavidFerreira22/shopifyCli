
import { useEffect } from "react";
import {
  useLoaderData,
  useFetcher,
  useNavigate,
} from "react-router";
import type {
  LoaderFunctionArgs,
  ActionFunctionArgs,
} from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";

// 1. LISTAR PRODUTOS COM PAGINAÇÃO
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  const direction = url.searchParams.get("direction");

  const response = direction === "previous"
    ? await admin.graphql(
        `#graphql
          query GetPreviousProducts($last: Int!, $before: String) {
            products(last: $last, before: $before) {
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
                hasPreviousPage
                startCursor
                endCursor
              }
            }
          }
        `,
        {
          variables: {
            last: 10,
            before: cursor,
          },
        },
      )
    : await admin.graphql(
        `#graphql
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
                hasPreviousPage
                startCursor
                endCursor
              }
            }
          }
        `,
        {
          variables: {
            first: 10,
            after: cursor,
          },
        },
      );

  const json = await response.json();

  return {
    products: json.data.products.edges,
    pageInfo: json.data.products.pageInfo,
  };
};

// 2. GUARDAR TÍTULO E METAFIELD
export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const productId = String(formData.get("productId") || "");
  const title = String(formData.get("title") || "").trim();
  const promotionMessage = String(
    formData.get("promotionMessage") || "",
  ).trim();

  if (!productId || !title) {
    return {
      error: "O ID e o título do produto são obrigatórios.",
    };
  }

  const response = await admin.graphql(
    `#graphql
      mutation UpdateProduct($product: ProductUpdateInput!) {
        productUpdate(product: $product) {
          product {
            id
            title
            metafield(namespace: "custom", key: "promotion_message") {
              value
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `,
    {
      variables: {
        product: {
          id: productId,
          title,
          metafields: [
            {
              namespace: "custom",
              key: "promotion_message",
              type: "single_line_text_field",
              value: promotionMessage,
            },
          ],
        },
      },
    },
  );

  const json = await response.json();
  const result = json.data?.productUpdate;

  if (!result?.product) {
    return { error: "A Shopify não confirmou a atualização." };
  }

  return {
    success: true,
    message: "Produto atualizado com sucesso!",
    product: result.product,
  };
};

// 3. PÁGINA DE PRODUTOS
export default function ProductsPage() {
  const { products, pageInfo } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const navigate = useNavigate();
  const shopify = useAppBridge();

  // 4. TOAST DE CONFIRMAÇÃO
  useEffect(() => {
    if (fetcher.data?.success) {
      shopify.toast.show("Produto atualizado com sucesso!");
    }

    if (fetcher.data?.error) {
      shopify.toast.show(fetcher.data.error);
    }
  }, [fetcher.data, shopify]);

  const goNext = () => {
    if (!pageInfo.endCursor) return;

    navigate(
      `/app/products?cursor=${encodeURIComponent(pageInfo.endCursor)}`,
    );
  };

  const goPrevious = () => {
    if (!pageInfo.startCursor) return;

    navigate(
      `/app/products?direction=previous&cursor=${encodeURIComponent(pageInfo.startCursor)}`,
    );
  };

  return (
    <s-page heading="Gestão de produtos">
      <s-section heading="Produtos da tua loja">
        <s-paragraph>
          Consulta os teus produtos, altera os títulos e configura
          as mensagens promocionais.
        </s-paragraph>

        {products.length === 0 && (
          <s-paragraph>
            Não foram encontrados produtos nesta página.
          </s-paragraph>
        )}

        {products.map((item: {
          node: {
            id: string;
            title: string;
            status: string;
            featuredImage?: { url: string } | null;
            metafield?: { value: string } | null;
          };
        }) => (
          <s-box
            key={item.node.id}
            padding="base"
            borderWidth="base"
            borderRadius="base"
          >
            <s-stack direction="block" gap="base">
              <s-stack direction="inline" gap="base" alignItems="center">
                {item.node.featuredImage?.url && (
                  <s-image
                    src={item.node.featuredImage.url}
                    alt={item.node.title}
                    aspectRatio="1"
                    objectFit="contain"
                    inlineSize="auto"
                  />
                )}

                <s-stack direction="block" gap="small">
                  <s-text type="strong">
                    {item.node.title}
                  </s-text>

                  <s-text color="subdued">
                    Estado: {item.node.status}
                  </s-text>
                </s-stack>
              </s-stack>

              <s-divider />

              <fetcher.Form method="post">
                <input
                  type="hidden"
                  name="productId"
                  value={item.node.id}
                />

                <s-stack direction="block" gap="base">
                  <s-text-field
                    label="Título do produto"
                    name="title"
                    value={item.node.title}
                  />

                  <s-text-field
                    label="Mensagem promocional"
                    name="promotionMessage"
                    value={
                      item.node.metafield?.value ?? ""
                    }
                  />

                  <s-button
                    type="submit"
                    variant="primary"
                    disabled={fetcher.state !== "idle"}
                    >
                    {fetcher.state !== "idle"
                        ? "A guardar..."
                        : "Guardar alterações"}
                    </s-button>
                </s-stack>
              </fetcher.Form>
            </s-stack>
          </s-box>
        ))}

        <s-divider />

        <s-stack direction="inline" gap="base">
          <s-button
            variant="secondary"
            disabled={!pageInfo.hasPreviousPage}
            onClick={goPrevious}
          >
            Anterior
          </s-button>

          <s-button
            disabled={!pageInfo.hasNextPage}
            onClick={goNext}
          >
            Seguinte
          </s-button>
        </s-stack>
      </s-section>
    </s-page>
  );
}
