import {
  DiscountClass,
  ProductDiscountSelectionStrategy,
} from '../generated/api';

export function cartLinesDiscountsGenerateRun(input) {
  const lines = input.cart.lines;

  if (!lines.length) {
    return { operations: [] };
  }

  const hasProductDiscountClass =
    input.discount.discountClasses.includes(DiscountClass.Product);

  if (!hasProductDiscountClass) {
    return { operations: [] };
  }

  // Somar as quantidades de todas as variantes do mesmo produto
  const productQuantities = new Map();

  for (const line of lines) {
    const productId = line.merchandise?.product?.id;

    if (!productId) continue;

    const currentQuantity = productQuantities.get(productId) || 0;

    productQuantities.set(
      productId,
      currentQuantity + line.quantity
    );
  }

  // Aplicar 10% às linhas dos produtos com 3 ou mais unidades
  const candidates = lines
    .filter((line) => {
      const productId = line.merchandise?.product?.id;

      return (
        productId &&
        productQuantities.get(productId) >= 3
      );
    })
    .map((line) => ({
      message: '10% de desconto a partir de 3 unidades',
      targets: [
        {
          cartLine: {
            id: line.id,
          },
        },
      ],
      value: {
        percentage: {
          value: 10,
        },
      },
    }));

  if (!candidates.length) {
    return { operations: [] };
  }

  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates,
          selectionStrategy: ProductDiscountSelectionStrategy.All,
        },
      },
    ],
  };
}
