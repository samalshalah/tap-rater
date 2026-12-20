-- Product page accuracy fixes, 2026-12-20 (owner-requested, from the product page audit).
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Content only: description, short_description and product_faqs on three products.
-- Slugs, titles, SKUs, prices, images, categories and order history are not touched.
--
-- Facts behind the wording: a Direct stand's QR code and NFC chip are written with the customer's
-- exact link (src/lib/direct-production.ts), so a printed stand's link cannot be changed;
-- Multi-Link links can be changed anytime. The LinkedIn FAQ named a retired "Connect Stand".
-- The Google FAQ used an old name for Google Reviews Management ($29 per location per month).
--
-- Every change only applies if the old text is still there; otherwise the whole block stops.
-- Undo: UPDATE products p SET description = b.description, short_description = b.short_description,
--   product_faqs = b.product_faqs, updated_at = now() FROM products_backup_20261220_accuracy b WHERE p.slug = b.slug;

DO $accuracy$
BEGIN
  CREATE TABLE products_backup_20261220_accuracy AS
    SELECT slug, description, short_description, product_faqs, updated_at FROM products
    WHERE slug IN ('rate-your-experience-stand', 'linkedin-follow-stand', 'google-review-stand');

  -- Rate Your Experience: the link cannot be changed later; several review sites need Multi-Link.
  UPDATE products
  SET description = replace(description,
        'Visitors open the feedback form, survey or review page you choose, and you can change that link later if your feedback tool changes.',
        'Visitors open the feedback form, survey or review page you choose. The printed code always opens that link, so choose one that will stay the same, or add Multi-Link to change your links anytime.'),
      short_description = replace(short_description,
        'Invite customers to review you on the sites they use: Google first, then the review sites for your business. Or open one review link or your feedback form.',
        'Invite customers to review you on the sites they use. With Multi-Link, one tap opens Google first, then the review sites for your business. Without it, the stand opens one review link or your feedback form.'),
      updated_at = now()
  WHERE slug = 'rate-your-experience-stand'
    AND description LIKE '%you can change that link later if your feedback tool changes.%'
    AND short_description LIKE 'Invite customers to review you on the sites they use: Google first, then the review sites for your business. Or open one review link or your feedback form.%';
  IF NOT FOUND THEN RAISE EXCEPTION 'rate-your-experience-stand has changed since this script was written'; END IF;

  -- LinkedIn Follow: the Connect Stand no longer exists.
  UPDATE products
  SET product_faqs = (
        SELECT jsonb_agg(CASE WHEN t.f->>'answer' LIKE '%Use the Connect Stand for personal professional introductions.%'
          THEN jsonb_set(t.f, '{answer}', to_jsonb(replace(t.f->>'answer',
            'Use the Connect Stand for personal professional introductions.',
            'For personal introductions, use the Business Contact Stand with your contact page or contact card.')))
          ELSE t.f END ORDER BY t.i)
        FROM jsonb_array_elements(product_faqs) WITH ORDINALITY t(f, i)),
      updated_at = now()
  WHERE slug = 'linkedin-follow-stand'
    AND product_faqs::text LIKE '%Use the Connect Stand for personal professional introductions.%';
  IF NOT FOUND THEN RAISE EXCEPTION 'linkedin-follow-stand has changed since this script was written'; END IF;

  -- Google Review Stand: describe Google Reviews Management by its real name and price.
  UPDATE products
  SET product_faqs = (
        SELECT jsonb_agg(CASE WHEN t.f->>'question' = 'Is there a separate service for managing Google reviews?'
          THEN jsonb_set(t.f, '{answer}', to_jsonb(
            'Yes. Google Reviews Management is an optional plan at $29 per location per month. It shows your ratings and review trends, prepares reply drafts you can edit, and submits your replies to Google in one click. Your stand keeps opening your Google review link whether or not you subscribe.'::text))
          ELSE t.f END ORDER BY t.i)
        FROM jsonb_array_elements(product_faqs) WITH ORDINALITY t(f, i)),
      updated_at = now()
  WHERE slug = 'google-review-stand'
    AND product_faqs::text LIKE '%Tap Rater Review Management is an optional software subscription%';
  IF NOT FOUND THEN RAISE EXCEPTION 'google-review-stand has changed since this script was written'; END IF;
END
$accuracy$;

-- Check (read-only):
-- SELECT slug, left(short_description, 120), updated_at FROM products
-- WHERE slug IN ('rate-your-experience-stand', 'linkedin-follow-stand', 'google-review-stand');
