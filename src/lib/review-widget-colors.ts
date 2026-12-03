/** Colours a business picks for the website widget's "Custom colours" style. Shared by the server and the account form. */
export type WidgetColors = { background: string; card: string; name: string; date: string; text: string };

/** Starting point when "Custom colours" is first chosen: white cards with no background, like "White cards". */
export const defaultWidgetColors: WidgetColors = { background: 'transparent', card: '#ffffff', name: '#1f2933', date: '#6b7280', text: '#1f2933' };

const hex = /^#[0-9a-f]{6}$/i;
/** Only #rrggbb (and "transparent" for the background) ever reaches the widget's CSS. */
export function cleanWidgetColors(value: unknown): WidgetColors {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const pick = (key: keyof WidgetColors) => typeof v[key] === 'string' && (hex.test(v[key] as string) || (key === 'background' && v[key] === 'transparent')) ? (v[key] as string).toLowerCase() : defaultWidgetColors[key];
  return { background: pick('background'), card: pick('card'), name: pick('name'), date: pick('date'), text: pick('text') };
}
export const widgetColorPattern = hex;
