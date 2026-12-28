const maxSearchTitleLength = 60;

/** Leaves "| Tap Rater" off a title that would be too long with it. Search engines show the site name separately. */
export function searchTitle(title: string) {
  return `${title} | Tap Rater`.length > maxSearchTitleLength ? { absolute: title } : title;
}

export function withoutSiteTitleSuffix(title: string) {
  return title.replace(/(?:\s*\|\s*Tap Rater)+\s*$/i, "").trim();
}
