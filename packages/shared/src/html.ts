const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escape a value for safe interpolation into an HTML string.
 *
 * Leaflet's `divIcon` and `bindTooltip` treat strings as HTML, and campus data
 * is edited by operators rather than compiled, so every dataset-derived value
 * that ends up in markup must pass through here.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}
