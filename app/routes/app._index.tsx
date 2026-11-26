
import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { useFetcher } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  // CRIAR DESCONTO
  if (intent === "generateDiscount") {
    const discountTitle = `Desconto 10% - ${Date.now()}`;

    const discountResponse = await admin.graphql(
      `#graphql
        mutation CreateAutomaticDiscount(
          $discount: DiscountAutomaticBasicInput!
        ) {
          discountAutomaticBasicCreate(
            automaticBasicDiscount: $discount
          ) {
            automaticDiscountNode {
              id
              automaticDiscount {
                ... on DiscountAutomaticBasic {
                  title
                  startsAt
                }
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
          discount: {
            title: discountTitle,
            startsAt: new Date().toISOString(),
            minimumRequirement: {
              quantity: {
                greaterThanOrEqualToQuantity: "3",
              },
            },
            customerGets: {
              value: {
                percentage: 0.1,
              },
              items: {
                all: true,
              },
            },
          },
        },
      },
    );

    const discountJson = await discountResponse.json();
    const result = discountJson.data?.discountAutomaticBasicCreate;

    const errors = [
      ...(result?.userErrors ?? []).map(
        (error: { message: string }) => error.message,
      ),
    ];

    if (errors.length > 0) {
      return {
        discountError: errors.join(" | "),
      };
    }

    if (!result?.automaticDiscountNode?.id) {
      return {
        discountError:
          "A Shopify não devolveu o ID do desconto. O desconto pode não ter sido criado.",
      };
    }

    return {
      discount: result.automaticDiscountNode,
    };
  }

  // CRIAR PRODUTO
  const color = ["Red", "Orange", "Yellow", "Green"][
    Math.floor(Math.random() * 4)
  ];

  const response = await admin.graphql(
    `#graphql
      mutation populateProduct($product: ProductCreateInput!) {
        productCreate(product: $product) {
          product {
            id
            title
            handle
            status
            variants(first: 10) {
              edges {
                node {
                  id
                  price
                  barcode
                  createdAt
                }
              }
            }
          }
        }
      }`,
    {
      variables: {
        product: {
          title: `${color} Snowboard`,
        },
      },
    },
  );

  const responseJson = await response.json();
  const product = responseJson.data!.productCreate!.product!;
  const variantId = product.variants.edges[0]!.node!.id!;

  const variantResponse = await admin.graphql(
    `#graphql
      mutation shopifyReactRouterTemplateUpdateVariant(
        $productId: ID!,
        $variants: [ProductVariantsBulkInput!]!
      ) {
        productVariantsBulkUpdate(
          productId: $productId,
          variants: $variants
        ) {
          productVariants {
            id
            price
            barcode
            createdAt
          }
        }
      }`,
    {
      variables: {
        productId: product.id,
        variants: [{ id: variantId, price: "100.00" }],
      },
    },
  );

  const variantResponseJson = await variantResponse.json();

  return {
    product: responseJson.data.productCreate.product,
    variant:
      variantResponseJson.data.productVariantsBulkUpdate.productVariants,
  };
};

export default function Index() {
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();

  const isLoading =
    ["loading", "submitting"].includes(fetcher.state) &&
    fetcher.formMethod === "POST";

  const generateProduct = () => {
    fetcher.submit({}, { method: "POST" });
  };

  const generateDiscount = () => {
    fetcher.submit(
      { intent: "generateDiscount" },
      { method: "POST" },
    );
  };

  const discount = fetcher.data?.discount;
  const discountError = fetcher.data?.discountError;
  const product = fetcher.data?.product;

  return (
    <s-page heading="Gestão da loja">

      <s-section heading="Gestão de produtos">
        <s-paragraph>
          Consulta e gere todos os produtos da tua loja.
        </s-paragraph>

        <s-button
          onClick={() => {
            window.location.href = "/app/products";
          }}
        >
          Abrir gestão de produtos
        </s-button>
      </s-section>


        <s-button
          onClick={() => {
            window.location.href = "/app/export-products";
          }}
        >
          Exportar todos os produtos (CSV)
        </s-button>


      <s-section heading="Gestão de encomendas">
        <s-paragraph>
          Consulta as últimas 20 encomendas recebidas pela aplicação.
        </s-paragraph>

        <s-button
          onClick={() => {
            window.location.href = "/app/orders";
          }}
        >
          Abrir gestão de encomendas
        </s-button>
      </s-section>


      <s-section heading="Criar desconto automático">
        <s-paragraph>
          Cria um desconto automático de 10% para encomendas com pelo menos
          3 unidades no carrinho. O desconto aplica-se a todos os produtos.
        </s-paragraph>

        <s-button
          onClick={generateDiscount}
          {...(isLoading ? { loading: true } : {})}
          disabled={isLoading}
        >
          Criar desconto de 10%
        </s-button>
      </s-section>

      {discount && (
        <s-section heading="Desconto criado com sucesso">
          <s-paragraph>
            A Shopify confirmou a criação do desconto.
          </s-paragraph>

          <s-box
            padding="base"
            borderWidth="base"
            borderRadius="base"
          >
            <s-stack direction="block" gap="base">
              <s-heading>Detalhes do desconto</s-heading>

              <s-paragraph>
                <s-text type="strong">Título: </s-text>
                {discount.automaticDiscount?.title}
              </s-paragraph>

              <s-paragraph>
                <s-text type="strong">ID: </s-text>
                {discount.id}
              </s-paragraph>

              <s-paragraph>
                <s-text type="strong">Começa em: </s-text>
                {discount.automaticDiscount?.startsAt
                  ? new Date(
                      discount.automaticDiscount.startsAt,
                    ).toLocaleString("pt-PT")
                  : "Não indicado"}
              </s-paragraph>

              <s-paragraph>
                <s-text type="strong">Desconto: </s-text>
                10%
              </s-paragraph>

              <s-paragraph>
                <s-text type="strong">Quantidade mínima: </s-text>
                3 unidades no carrinho
              </s-paragraph>

              <s-paragraph>
                <s-text type="strong">Produtos abrangidos: </s-text>
                Todos os produtos
              </s-paragraph>
            </s-stack>
          </s-box>
        </s-section>
      )}

      {discountError && (
        <s-section heading="Erro ao criar o desconto">
          <s-paragraph>
            A Shopify não conseguiu criar o desconto. Mensagem devolvida:
          </s-paragraph>

          <s-box
            padding="base"
            borderWidth="base"
            borderRadius="base"
          >
            <s-text>{discountError}</s-text>
          </s-box>
        </s-section>
      )}

      <s-section heading="Criar produto de teste">
        <s-paragraph>
          Também podes continuar a testar a criação de produtos.
        </s-paragraph>

        <s-button
          onClick={generateProduct}
          {...(isLoading ? { loading: true } : {})}
          disabled={isLoading}
        >
          Criar produto
        </s-button>

        {product && (
          <s-box
            padding="base"
            borderWidth="base"
            borderRadius="base"
          >
            <s-stack direction="block" gap="base">
              <s-heading>Produto criado</s-heading>

              <s-paragraph>
                {product.title}
              </s-paragraph>

              <s-button
                onClick={() => {
                  shopify.intents.invoke?.("edit:shopify/Product", {
                    value: product.id,
                  });
                }}
                variant="secondary"
              >
                Editar produto
              </s-button>

              <s-heading>Dados do produto</s-heading>
              <pre style={{ whiteSpace: "pre-wrap" }}>
                {JSON.stringify(product, null, 2)}
              </pre>

              <s-heading>Dados da variante</s-heading>
              <pre style={{ whiteSpace: "pre-wrap" }}>
                {JSON.stringify(fetcher.data?.variant, null, 2)}
              </pre>
            </s-stack>
          </s-box>
        )}
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
