/**
 * Convert plain AI output into minimal HTML for the rich editor (body fragment).
 */
export function plainTextToEditorHtml(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '<p><br></p>';
  const escaped = trimmed
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const paragraphs = escaped.split(/\n{2,}/);
  return paragraphs
    .map((block) => {
      const withBreaks = block.replace(/\n/g, '<br/>');
      return `<p>${withBreaks || '<br>'}</p>`;
    })
    .join('');
}

/**
 * Rough plain-text extraction for search / legacy formattedText field.
 */
export function htmlToPlainText(html: string): string {
  if (!html || !html.trim()) return '';
  let t = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  t = t
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  return t.replace(/\n{3,}/g, '\n\n').trim();
}

export function wrapHtmlDocument(bodyInnerHtml: string, textColor: string, bgColor: string): string {
  const safeBody = bodyInnerHtml.trim() || '<p>—</p>';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"/>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 16px; line-height: 1.55; color: ${textColor}; background: ${bgColor}; }
  img { max-width: 100%; height: auto; }
  table { border-collapse: collapse; width: 100%; }
  td, th { border: 1px solid rgba(128,128,128,0.35); padding: 6px; }
</style></head><body>${safeBody}</body></html>`;
}
