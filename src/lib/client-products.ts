import data from "@/data/client-catalog.json";
import type { ClientProduct } from "./client-catalog-shape";
import type { CatalogCategory } from "@/data/migrated-products";

const products = data.products as ClientProduct[];
export const catalogCategories = data.categories as CatalogCategory[];
export const businessPages = data.businessPages;
export function getActiveProducts() { return products.filter(product => product.isActive); }
export function getProductBySlug(slug: string) { return products.find(product => product.slug === slug && product.isActive); }
export function getCatalogCategories() {
  const active = new Set(getActiveProducts().map(product => product.categorySlug));
  return catalogCategories.filter(category => active.has(category.slug));
}
