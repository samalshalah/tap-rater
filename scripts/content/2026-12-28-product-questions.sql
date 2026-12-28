-- Reword 11 product questions, 2026-12-28 (wording approved by the owner in chat).
-- Target: tap-rater / tap-rater-production-20261104 (br-damp-fire-atg7dt22), database neondb.
-- Only products.product_faqs on 10 stands. Order of questions and all other fields stay the same.
-- All or nothing: stops with an error unless exactly 11 questions and 10 products match the old text.
-- Undo: UPDATE products p SET product_faqs = b.product_faqs, updated_at = now()
--   FROM products_backup_20261228_faqs b WHERE p.slug = b.slug;
DO $do$
DECLARE hits int; rows_changed int;
BEGIN
  CREATE TEMP TABLE faq_changes (slug text, old_q text, old_a text, new_q text, new_a text) ON COMMIT DROP;
  INSERT INTO faq_changes VALUES
    ('facebook-follow-stand', 'Does tapping the stand automatically take action on Facebook?', 'No. The stand opens your Facebook link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping make people follow our Facebook Page automatically?', 'No. A tap opens your Page. Visitors choose whether to follow, and may need to sign in to Facebook first.'),
    ('linkedin-follow-stand', 'Does tapping the stand automatically take action on LinkedIn?', 'No. The stand opens your LinkedIn link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping make people follow us on LinkedIn automatically?', 'No. A tap opens your LinkedIn page. Visitors choose whether to follow or connect, and may need to sign in first.'),
    ('pinterest-follow-stand', 'Does tapping the stand automatically take action on Pinterest?', 'No. The stand opens your Pinterest link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping make people follow us on Pinterest automatically?', 'No. A tap opens your Pinterest page. Visitors choose whether to follow you or save a Pin, and may need to sign in first.'),
    ('snapchat-follow-stand', 'Does tapping the stand automatically take action on Snapchat?', 'No. The stand opens your Snapchat link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping add us on Snapchat automatically?', 'No. A tap opens your Snapchat profile. Visitors choose whether to add you.'),
    ('tiktok-follow-stand', 'Does tapping the stand automatically take action on TikTok?', 'No. The stand opens your TikTok link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping make people follow us on TikTok automatically?', 'No. A tap opens your TikTok profile. Visitors can watch your videos and choose whether to follow, and may need to sign in first.'),
    ('x-follow-stand', 'Does tapping the stand automatically take action on X?', 'No. The stand opens your X link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping make people follow us on X automatically?', 'No. A tap opens your X profile. Visitors choose whether to follow, and may need to sign in first.'),
    ('youtube-follow-stand', 'Does tapping the stand automatically take action on YouTube?', 'No. The stand opens your YouTube link. Visitors decide whether to follow, connect, subscribe, or browse and may need to sign in. It does not access their account or complete an action for them.', 'Will tapping subscribe people to our channel automatically?', 'No. A tap opens your YouTube channel. Visitors choose whether to subscribe, and need to sign in to do it.'),
    ('pinterest-follow-stand', 'Should I make boards for specific customers?', 'Boards grouped by style, season or occasion help visitors find ideas quickly. Keep the stand linked to your profile so every board is one tap away.', 'How should I organize my Pinterest boards?', 'Group them by style, season or occasion, so visitors find ideas quickly. Link the stand to your profile if you want people to see all your public boards.'),
    ('opencare-review-stand', 'Will an Opencare stand provide unrestricted review access?', 'No. It only opens the URL you supply. Any appointment, account, or feedback requirements remain controlled by the destination service. Confirm the patient-facing workflow before ordering.', 'Can anyone who taps leave an Opencare review?', 'Not always. The stand opens your practice''s Opencare page, and Opencare decides who can leave a review. It may ask for an account or a past appointment, so check how it works for your patients before you order.'),
    ('cars-review-stand', 'Will the stand synchronize our vehicle inventory?', 'No. It opens your selected page and does not manage inventory or dealership software. Your Cars.com destination remains responsible for the listings and customer actions shown after the tap.', 'Will the stand update our Cars.com inventory?', 'No. The stand only opens the Cars.com page you choose. You keep managing your vehicle listings the way you do now.'),
    ('connect-with-us-stand', 'Does the stand automatically collect a visitor''s phone number?', 'No. A tap opens your link. Contact information is only submitted if the visitor chooses to use a form or another contact feature on the destination page.', 'Will I get a visitor''s phone number when they tap?', 'No. A tap only opens your link. You get their details only if they choose to share them, for example by filling in a form on your page.');

  SELECT count(*) INTO hits FROM products p
    CROSS JOIN LATERAL jsonb_array_elements(p.product_faqs) e
    JOIN faq_changes c ON c.slug = p.slug AND e->>'question' = c.old_q AND e->>'answer' = c.old_a;
  IF hits <> 11 THEN RAISE EXCEPTION 'Expected 11 matching questions, found %', hits; END IF;

  CREATE TABLE products_backup_20261228_faqs AS
    SELECT slug, product_faqs, updated_at FROM products WHERE slug IN ('facebook-follow-stand', 'linkedin-follow-stand', 'pinterest-follow-stand', 'snapchat-follow-stand', 'tiktok-follow-stand', 'x-follow-stand', 'youtube-follow-stand', 'opencare-review-stand', 'cars-review-stand', 'connect-with-us-stand');

  UPDATE products p SET product_faqs = n.faqs, updated_at = now()
  FROM (
    SELECT p2.slug, jsonb_agg(CASE WHEN c.slug IS NULL THEN e.item
      ELSE e.item || jsonb_build_object('question', c.new_q, 'answer', c.new_a) END ORDER BY e.pos) AS faqs
    FROM products p2
    CROSS JOIN LATERAL jsonb_array_elements(p2.product_faqs) WITH ORDINALITY AS e(item, pos)
    LEFT JOIN faq_changes c ON c.slug = p2.slug AND e.item->>'question' = c.old_q AND e.item->>'answer' = c.old_a
    WHERE p2.slug IN ('facebook-follow-stand', 'linkedin-follow-stand', 'pinterest-follow-stand', 'snapchat-follow-stand', 'tiktok-follow-stand', 'x-follow-stand', 'youtube-follow-stand', 'opencare-review-stand', 'cars-review-stand', 'connect-with-us-stand')
    GROUP BY p2.slug
  ) n WHERE p.slug = n.slug;
  GET DIAGNOSTICS rows_changed = ROW_COUNT;
  IF rows_changed <> 10 THEN RAISE EXCEPTION 'Expected 10 products, changed %', rows_changed; END IF;
  SELECT count(*) INTO hits FROM products p
    CROSS JOIN LATERAL jsonb_array_elements(p.product_faqs) e
    JOIN faq_changes c ON c.slug = p.slug AND e->>'question' = c.new_q AND e->>'answer' = c.new_a;
  IF hits <> 11 THEN RAISE EXCEPTION 'Expected 11 new questions, found %', hits; END IF;
END
$do$;
