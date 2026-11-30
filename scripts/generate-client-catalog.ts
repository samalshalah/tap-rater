import { writeFileSync } from "node:fs";
import { migratedProducts, catalogCategories } from "../src/data/migrated-products";
import { lockedBusinessUses } from "../src/lib/catalog-architecture";
import { clientCatalogFields } from "../src/lib/client-catalog-shape";

const products = migratedProducts.map(product => Object.fromEntries(clientCatalogFields
  .filter(key => product[key] !== undefined).map(key => [key, product[key]])));
const businessPages = lockedBusinessUses.filter(b => b.isActive).map(({slug,title}) => ({slug,title}));
writeFileSync("src/data/client-catalog.json", JSON.stringify({products,categories:catalogCategories,businessPages}) + "\n");
