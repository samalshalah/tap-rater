# Public storefront performance

Owner-approved wave treatment (2026-11-30): phones below 768 px show the approved static wave image without downloading Three.js. Wider screens retain the approved animation. Reduced-motion users receive the static image. The original Wave component and palette/fallback assets remain byte-identical to the approved design.

Public pages inline their route styles to avoid a render-blocking stylesheet request. Account/admin base styles and Google Reviews setup styles load only in their own route layouts. Business collection images advertise the actual two-/three-column sizes.

Anonymous Shop and Business HTML uses the bounded edge cache described in deployment.md. Authenticated views, filters, RSC navigation, and checkout bypass it. Evaluate performance with repeated default Lighthouse mobile runs; record all runs, including slower samples, rather than reporting only the best result.
