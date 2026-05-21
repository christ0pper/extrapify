import { parse } from 'node-html-parser';

export function extractReadableContent(html: string, sourceUrl?: string): string {
  try {
    void sourceUrl;
    const root = parse(html);

    // Remove noise elements
    const noiseSelectors = [
      'script',
      'style',
      'noscript',
      'nav',
      'header',
      'footer',
      'aside',
      'iframe',
      'svg',
      'form',
      '[role="navigation"]',
      '[role="banner"]',
      '[role="contentinfo"]',
      '.nav',
      '.navbar',
      '.sidebar',
      '.footer',
      '.header',
      '.ads',
      '.advertisement',
      '.cookie-banner',
      '.popup',
    ];

    for (const selector of noiseSelectors) {
      root.querySelectorAll(selector).forEach((el) => el.remove());
    }

    // Try to find the main content area first
    const contentSelectors = [
      'main',
      'article',
      '[role="main"]',
      '.content',
      '.main-content',
      '.post-content',
      '.article-body',
      '.entry-content',
      '#content',
      '#main',
    ];

    let contentEl = null;
    for (const selector of contentSelectors) {
      contentEl = root.querySelector(selector);
      if (contentEl) break;
    }

    // Fall back to body if no content area found
    const target = contentEl || root.querySelector('body') || root;

    // Extract and clean text
    let content = target
      .textContent
      .replace(/\t/g, ' ')
      .replace(/\n{3,}/g, '\n\n')  // collapse excessive newlines
      .replace(/[ ]{2,}/g, ' ')     // collapse multiple spaces
      .trim();

    // Fallback if content is still too short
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
  } catch {
    // Ultimate fallback — strip tags manually
    return html
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 5000);
  }
}
