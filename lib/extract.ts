import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';

export function extractReadableContent(html: string, url: string) {
  try {
    const dom = new JSDOM(html, { url });

    const reader = new Readability(dom.window.document);
    const article = reader.parse();

    // Main readable content
    let content = article?.textContent || '';

    // Fallback if readability fails
    if (!content || content.length < 200) {
      content = html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 5000);
    }

    return content;
  } catch (err) {
    // Ultimate fallback
    return html.slice(0, 5000);
  }
}