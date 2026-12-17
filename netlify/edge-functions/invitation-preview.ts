type Invitation = {
  slug?: string;
  label?: string;
  title?: string;
  description?: string | null;
  image_overrides?: Record<string, string>;
  text_overrides?: Record<string, string>;
  content_html?: string | null;
  extra_html?: string | null;
  thumb?: string;
};

type Media = { id: number; url: string; type: string };

function env(key: string): string {
  const runtime = (globalThis as typeof globalThis & {
    Netlify?: { env?: { get(name: string): string | undefined } };
  }).Netlify;
  try {
    return runtime?.env?.get(key)?.trim() || '';
  } catch {
    return '';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isBrandAsset(value: string): boolean {
  return /(?:logo|brand|branding|invite[-_ ]?me|bydreamy)/i.test(value);
}

function isImageAsset(value: string): boolean {
  return /\.(?:jpe?g|png|webp|gif|avif)(?:[?#].*)?$/i.test(value.trim());
}

function imageExtension(value: string): string {
  const match = value.match(/\.([^.?#]+)(?:[?#]|$)/);
  return match ? match[1].toLowerCase() : '';
}

// Prefer JPG/JPEG for WhatsApp compatibility, then other formats
function imageScore(url: string): number {
  const ext = imageExtension(url);
  if (ext === 'jpg' || ext === 'jpeg') return 10;
  if (ext === 'png') return 5;
  if (ext === 'webp') return 1;
  return 0;
}

function absoluteImageUrl(value: string, origin: string, assetBase: string): string | null {
  const raw = value.trim();
  if (!raw || raw === '__hidden__' || raw.startsWith('media:')) return null;
  try {
    const base = assetBase.replace(/\/+$/, '');
    const resolved = raw.startsWith('/') && base && /^\/(?:wp-content|wp-includes|site-css)\//.test(raw)
      ? new URL(`${base}${raw}`)
      : new URL(raw, origin);
    return resolved.protocol === 'https:' || resolved.protocol === 'http:' ? resolved.href : null;
  } catch {
    return null;
  }
}

function htmlImageUrls(markup: string): string[] {
  const urls: string[] = [];
  const pattern = /(?:src|data-src)\s*=\s*["']([^"']+)["']|url\(\s*["']?([^"')]+)["']?\s*\)/gi;
  let match = pattern.exec(markup);
  while (match) {
    urls.push(match[1] || match[2]);
    match = pattern.exec(markup);
  }
  return urls;
}

async function publicPhoto(page: Invitation, apiUrl: string, apiKey: string, origin: string): Promise<string | null> {
  const overrides = Object.entries(page.image_overrides || {}).filter(
    ([source, target]) => typeof target === 'string' && !isBrandAsset(`${source} ${target}`),
  );
  const scoreSource = (source: string) => {
    const normalized = source.replace(/\\/g, '/').toLowerCase();
    if (/(?:background|landscape|frame|ornament|pattern)/.test(normalized)) return 0;
    if (/(?:couple|pengantin|mempelai|hero)/.test(normalized)) return 4;
    if (/(?:^|\/)utary\.jpg$/.test(normalized)) return 3;
    if (/(?:^|\/)cover[^/]*\.(?:jpe?g|png|webp)$/.test(normalized)) return 2;
    return 1;
  };
  const preferred = overrides.sort(([sourceA], [sourceB]) => scoreSource(sourceB) - scoreSource(sourceA));
  const mediaIds = [...new Set(preferred.map(([, target]) => {
    const match = target.match(/^media:(\d+)$/);
    return match ? Number(match[1]) : null;
  }).filter((id): id is number => id !== null))];
  const mediaById = new Map<number, string>();

  if (mediaIds.length) {
    const mediaUrl = new URL(`${apiUrl}/rest/v1/media`);
    mediaUrl.searchParams.set('id', `in.(${mediaIds.join(',')})`);
    mediaUrl.searchParams.set('type', 'eq.image');
    mediaUrl.searchParams.set('select', 'id,url,type');
    const response = await fetch(mediaUrl, { headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` } });
    if (response.ok) {
      const media = await response.json() as Media[];
      media.forEach((item) => {
        if (item.type === 'image' && !isBrandAsset(item.url)) mediaById.set(item.id, item.url);
      });
    }
  }

  const apiHost = (() => {
    try {
      return new URL(apiUrl).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();
  const isStaleSupabase = (value: string) => {
    try {
      const host = new URL(value).hostname.toLowerCase();
      return Boolean(apiHost && host.endsWith('.supabase.co') && host !== apiHost);
    } catch {
      return false;
    }
  };
  const assetBase = env('VITE_ASSET_BASE');
  const resolvedOverrides = preferred
    .map(([source, target]) => ({
      sourceScore: scoreSource(source),
      url: target.startsWith('media:') ? mediaById.get(Number(target.slice('media:'.length))) || '' : target,
    }))
    .sort(
      (a, b) =>
        Number(isStaleSupabase(a.url)) - Number(isStaleSupabase(b.url)) ||
        b.sourceScore - a.sourceScore ||
        imageScore(b.url) - imageScore(a.url),
    )
    .map((item) => item.url);
  const htmlImages = htmlImageUrls(`${page.content_html || ''}\n${page.extra_html || ''}`)
    .filter((url) => !isBrandAsset(url))
    .sort((a, b) => Number(isStaleSupabase(a)) - Number(isStaleSupabase(b)) || imageScore(b) - imageScore(a));
  const candidates = [
    ...resolvedOverrides,
    ...htmlImages,
    page.thumb || '',
  ];

  for (const candidate of candidates) {
    if (isBrandAsset(candidate) || !isImageAsset(candidate) || isStaleSupabase(candidate)) continue;
    const resolved = absoluteImageUrl(candidate, origin, assetBase);
    if (resolved) return resolved;
  }
  return null;
}

function shareImageUrl(image: string, origin: string): string {
  const source = new URL(image);
  if (
    !/^[a-z0-9-]+\.supabase\.co$/i.test(source.hostname) ||
    !source.pathname.startsWith('/storage/v1/object/public/assets/')
  ) {
    return image;
  }
  // Konversi WebP -> JPG 1200x630 via Netlify Image CDN agar kompatibel dengan WhatsApp
  const transformed = new URL('/.netlify/images', origin);
  transformed.searchParams.set('url', source.href);
  transformed.searchParams.set('w', '1200');
  transformed.searchParams.set('h', '630');
  transformed.searchParams.set('fit', 'cover');
  transformed.searchParams.set('fm', 'jpg');
  transformed.searchParams.set('q', '85');
  return transformed.href;
}

const COUPLE_STOPWORDS = /photo|video|akad|resepsi|bapak|ibu|putra|putri|wedding|\bby\b/i;
const COUPLE_PATTERN = /^[\p{L} .''-]{2,30}\s+&\s+[\p{L} .''-]{2,30}$/u;

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max).trimEnd()}…`;
}

/**
 * Nama kedua mempelai untuk og:title. Label undangan dipakai bila sudah
 * berbentuk "A & B"; kalau tidak (mis. label "Puput"), dicari dari
 * text_overrides — nilai yang paling sering muncul dan berbentuk pasangan nama.
 */
function coupleName(page: Invitation): string {
  const direct = page.label?.trim() || page.title?.trim() || '';
  if (direct.length <= 60 && /&|\bdan\b/i.test(direct)) return direct;

  const votes = new Map<string, number>();
  for (const value of Object.values(page.text_overrides || {})) {
    const candidate = String(value ?? '').trim();
    if (!COUPLE_PATTERN.test(candidate) || COUPLE_STOPWORDS.test(candidate)) continue;
    votes.set(candidate, (votes.get(candidate) || 0) + 1);
  }
  let best = '';
  let bestVotes = 0;
  for (const [candidate, count] of votes) {
    if (count > bestVotes) {
      best = candidate;
      bestVotes = count;
    }
  }
  return best || direct || 'Undangan Pernikahan';
}

function withMetadata(html: string, requestUrl: URL, page: Invitation, image: string | null): string {
  const couple = coupleName(page);
  const title = /^undangan\b/i.test(couple) ? couple : `Undangan Pernikahan ${couple}`;
  const rawDescription = page.description?.trim() || '';
  const customDescription = rawDescription && !/^preview\s+tema\b/i.test(rawDescription) ? rawDescription : '';
  const description = truncate(
    customDescription ||
      `Undangan pernikahan ${couple}. Kami mengundang Anda untuk hadir dan memberikan doa restu.`,
    200,
  );
  const tags = [
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(requestUrl.href)}">`,
    '<meta property="og:type" content="website">',
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="description" content="${escapeHtml(description)}">`,
  ];
  if (image) {
    tags.push(
      `<meta property="og:image" content="${escapeHtml(image)}">`,
      `<meta property="og:image:alt" content="${escapeHtml(couple)}">`,
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      `<meta name="twitter:image" content="${escapeHtml(image)}">`,
    );
  }
  const head = tags.join('\n    ');
  const withTitle = /<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)
    ? html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    : html.replace(/<head\b[^>]*>/i, (match) => `${match}\n    <title>${escapeHtml(title)}</title>`);
  return withTitle.replace(/<\/head>/i, `    ${head}\n  </head>`);
}

export const config = { path: '/u/*' };

export default async function invitationPreview(request: Request, context: { next(): Promise<Response> }): Promise<Response> {
  const response = await context.next();
  if (!response.headers.get('content-type')?.includes('text/html')) return response;

  const requestUrl = new URL(request.url);
  const slug = requestUrl.pathname.replace(/^\/u\//, '').replace(/\/$/, '');
  const apiUrl = env('VITE_SUPABASE_URL').replace(/\/+$/, '');
  const apiKey = env('VITE_SUPABASE_ANON_KEY');
  if (!slug || !apiUrl || !apiKey) return response;

  try {
    const pageUrl = new URL(`${apiUrl}/rest/v1/pages`);
    pageUrl.searchParams.set('slug', `eq.${slug}`);
    pageUrl.searchParams.set('status', 'eq.published');
    pageUrl.searchParams.set(
      'select',
      'slug,label,title,description,image_overrides,text_overrides,content_html,extra_html,thumb',
    );
    pageUrl.searchParams.set('limit', '1');
    const pageResponse = await fetch(pageUrl, {
      headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` },
    });
    if (!pageResponse.ok) return response;
    const [page] = await pageResponse.json() as Invitation[];
    if (!page) return response;

    const image = await publicPhoto(page, apiUrl, apiKey, requestUrl.origin);
    const shareImage = image ? shareImageUrl(image, requestUrl.origin) : null;

    const html = withMetadata(await response.text(), requestUrl, page, shareImage);
    const headers = new Headers(response.headers);
    headers.set('cache-control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600');
    return new Response(html, { status: response.status, statusText: response.statusText, headers });
  } catch {
    return response;
  }
}