export const defaultSocialImage = {
  url: "/social/tap-rater-custom-google-20261015.png",
  width: 1300,
  height: 1300,
  alt: "Tap Rater custom Google Review stand with logo, business name and QR customization"
};

// Lets Google show a large photo preview (mobile results, Discover, Images) for indexable pages.
// A page that sets its own robots replaces this, so indexable pages must reuse it.
export const indexableRobots = { "max-image-preview": "large" } as const;
