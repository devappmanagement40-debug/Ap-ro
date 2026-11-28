import type { ProductType } from "./schema";

/** Legacy type values are normalized into the app's single product list. */
export function normalizeProductType(_value: unknown): ProductType {
  return "stability";
}
