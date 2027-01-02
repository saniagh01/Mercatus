export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export function getStockStatus(
  stockQuantity: number,
  lowStockThreshold: number
): StockStatus {
  if (stockQuantity <= 0) {
    return "out_of_stock";
  }
  if (stockQuantity <= lowStockThreshold) {
    return "low_stock";
  }
  return "in_stock";
}

export function withStockStatus<
  T extends { stock_quantity: number; low_stock_threshold: number }
>(product: T) {
  return {
    ...product,
    stock_status: getStockStatus(
      product.stock_quantity,
      product.low_stock_threshold
    ),
  };
}