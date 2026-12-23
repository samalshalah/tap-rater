# Tap Rater Design System

The one look for taprater.com: the public site, sign-in pages, the client account and admin. It describes what the code does today. When you change the look, change this file in the same commit.

## Authority order

1. The owner's decisions
2. This file
3. Existing Tap Rater components, tokens and classes
4. Generic design advice (including UI UX Pro Max, which is QA only)

Never change without the owner's approval: prices, product data, checkout, Stripe, the stand artwork, or the core brand (purple, navy, Plus Jakarta Sans).

## Colors

| Role | Value | Tailwind |
| --- | --- | --- |
| Text (ink, navy) | `#090e36` | `text-ink` |
| Secondary text | `#4b536f` | `text-muted` |
| Lines and card borders | `#e6e7f0` | `border-line` |
| Brand (buttons, links, active states) | `#6035ff` | `bg-brand`, `text-brand`, `purple-600` |
| Brand hover | `#4c20e2` | `brand-dark`, `purple-700` |
| Soft background | `#f6f8ff` | `bg-soft`, `bg-panel` |
| Input borders | `#dcdde9` | |
| Outline button border | `#d8cff2` | `purple-200` |
| Eyebrow labels | `#5364b5` | |

- `purple-50` to `purple-950` is the brand tint scale (Tailwind's default purple is replaced). Use it for tints such as `bg-purple-50`. Do not use teal, violet or other color names for brand color.
- Status colors keep their meaning: green (emerald) for success, amber for warnings, red for errors. Always pair color with words.
- The old teal (`#0b7a75`) and grey-green palette are retired. Do not bring them back.

## Font

- Plus Jakarta Sans, self-hosted as `TapRaterJakarta` (`/assets/plus-jakarta-sans-account.woff2`, declared in `src/app/prismatic.css`, loaded on every page from `src/app/layout.tsx`).
- Stack: `TapRaterJakarta, "Plus Jakarta Sans", "Segoe UI", Arial, Helvetica, sans-serif`.
- Page titles (`h1`) are bold (720). Section headings (`h2`, `h3`) are 500. Body text is 400.
- Eyebrow labels: 11px uppercase, wide letter spacing, `#5364b5`.
- Do not add other fonts (Aptos, Inter and so on).

## Buttons

| Where | Height | Corners | Text |
| --- | --- | --- | --- |
| Public pages and sign-in pages | 44px | 6px | 13px, weight 650 |
| Client account workspace | 36px | 6px | 13px |
| Buttons inside account tables | 32px | 6px | |
| Dialogs | as their page | 6px | |
| Admin | 40px (44px in the main admin content) | 6px | 12px |

- Primary: `tr-button-primary` (or `tr-button-secondary`): purple fill, white text, hover `#4c20e2`.
- Secondary: `tr-button-outline` (or `tr-button-ghost`): white fill, `#d8cff2` border, purple text.
- Use these classes instead of styling buttons by hand. No black or fully round main buttons.

## Inputs

- 44px tall, 6px corners, `#dcdde9` border, white fill, 14px text (40px inside account dialogs).
- Inputs and the buttons beside them have the same height, so they line up.

## Cards, panels and dialogs

- Cards: 12px corners, `#e6e7f0` border, white fill, very light shadow. This covers product cards, business cards, account cards and sign-in cards.
- Large panels (page hero boxes, feature sections): 16px corners.
- Dialogs: 16px corners.
- Pills and badges: fully round.
- Do not invent new corner sizes.

## Where the styles live

| File | Loaded on | Purpose |
| --- | --- | --- |
| `src/app/globals.css` | every page | Tokens (`--tr-*`), base element styles, shared `tr-*` classes |
| `src/app/prismatic.css` | every page | Public site look, scoped to `.tr-prismatic-storefront` |
| `src/app/prismatic-account.css` | `/account` | Account and sign-in look, scoped to `.tr-prismatic-account` |
| `src/app/workspace-base.css`, `src/app/workspace.css` | `/account`, `/admin` | Older shared account/admin layout; the prismatic files above override its colors and sizes |
| `src/app/admin-workspace.css`, `src/app/prismatic-admin.css`, `src/app/admin-template.css` | `/admin` | Admin look, scoped to `.tr-prismatic-admin` |
| `*.module.css` next to a page or component | that page | Page-specific layout |

`src/components/layout/site-shell.tsx` picks the wrapper class for each route. Pages outside every wrapper (for example the shared heat map report) use the root tokens in `globals.css`, which match the values above.

New styles: use Tailwind tokens (`ink`, `muted`, `line`, `brand`, `soft`, `purple-*`) and the shared `tr-*` classes first. Add a page module only for layout. Avoid new `!important` rules: if something does not take effect, find the rule that wins instead of stacking another override.

## Layout and behavior

- Mobile first. Check 375px, 768px, 1024px and 1440px for big changes.
- On phones, public pages show a bottom tab bar (Home, Shop, Cart, Account). The active tab is purple.
- Keep touch targets at least 44px on public pages.
- Product images sit on white, uncropped (`object-contain`).
- Wide tables scroll sideways rather than squeezing columns.
- Animation only where it helps, and it must respect reduced motion.

## Accessibility

- Visible focus ring on every control.
- Icon-only buttons need an `aria-label`. Decorative icons get `aria-hidden="true"`.
- Form fields have visible labels.
- Do not rely on color alone for status.

## Icons

`lucide-react`, 14 to 16px in dense controls and 20 to 22px in header actions. Platform logos are images, not icons.
