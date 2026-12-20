-- Product FAQ and description stand names, 2026-12-20 (owner-requested, from the product page audit).
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- The buying-guide sentences in src/data/product-buying-guides.ts were also stored as product FAQs
-- (and one description). This fixes the stored copies to the same wording as commit 37cd95bd:
-- no "Branded design", "Custom Stand", "Website or Custom Stand" or "Information or Custom Stand".
-- Content only: description and product_faqs on four products. Nothing else changes.
-- Undo: UPDATE products p SET description = b.description, product_faqs = b.product_faqs, updated_at = now()
--   FROM products_backup_20261220_stand_names b WHERE p.slug = b.slug;

DO $names$
DECLARE
  pairs text[][] := ARRAY[
    ['choose an Information or Custom Stand with an appropriate general login URL', 'choose the Business Information Stand with your general resident login page'],
    ['For your own website, choose the Website or Custom Stand to make the visitor''s next step clear.', 'For your own website, choose the Business Services Stand or the Business Information Stand so the printed message matches the page.'],
    ['Use the Branded design to identify the intended practice or provider clearly, and test', 'Print the practice or provider name on the stand so patients know whose profile it opens, and test'],
    ['such as Patient Resources or a Custom Stand.', 'such as the Patient Resources Stand.'],
    ['the Patient Resources or Custom Stand may be a clearer match', 'the Patient Resources Stand may be a clearer match']
  ];
  pair text[];
  changed int;
  changed_desc int;
BEGIN
  CREATE TABLE products_backup_20261220_stand_names AS
    SELECT slug, description, product_faqs, updated_at FROM products
    WHERE slug IN ('apartments-review-stand', 'findlaw-review-stand', 'ratemds-review-stand', 'caredash-review-stand');

  FOREACH pair SLICE 1 IN ARRAY pairs LOOP
    UPDATE products
    SET product_faqs = (
          SELECT jsonb_agg(jsonb_set(t.f, '{answer}', to_jsonb(replace(t.f->>'answer', pair[1], pair[2]))) ORDER BY t.i)
          FROM jsonb_array_elements(product_faqs) WITH ORDINALITY t(f, i)),
        updated_at = now()
    WHERE slug IN ('apartments-review-stand', 'findlaw-review-stand', 'ratemds-review-stand', 'caredash-review-stand')
      AND EXISTS (SELECT 1 FROM jsonb_array_elements(product_faqs) e WHERE position(pair[1] in e->>'answer') > 0);
    GET DIAGNOSTICS changed = ROW_COUNT;

    UPDATE products SET description = replace(description, pair[1], pair[2]), updated_at = now()
    WHERE slug IN ('apartments-review-stand', 'findlaw-review-stand', 'ratemds-review-stand', 'caredash-review-stand')
      AND position(pair[1] in coalesce(description, '')) > 0;
    GET DIAGNOSTICS changed_desc = ROW_COUNT;
    IF changed + changed_desc <> 1 THEN RAISE EXCEPTION 'Expected one row for "%", found %', pair[1], changed + changed_desc; END IF;
  END LOOP;
END
$names$;
