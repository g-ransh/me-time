import type { ReplaySegment, SportStreamSource } from './index';

interface ResolveResponse {
  segments: ReplaySegment[];
  fallbackPageUrl: string;
}

interface ResolveCacheEntry {
  expiresAt: number;
  payload: ResolveResponse;
}

const RESOLVE_CACHE = new Map<string, ResolveCacheEntry>();
const RESOLVE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FETCH_TIMEOUT_MS = 9000;

const ALLOWED_REPLAY_DOMAINS = [
  'fullreplays.com',
  'footyfull.com',
  'basketball-video.com',
  'nfl-video.com',
  'fullfightreplays.com',
  'watchwrestlingup.org',
  'watch-wrestling.eu',
  'allthebestfights.com',
  'fullraces.com',
  'fullmatchsports.cc',
  'footballorigin.com',
  'soccerfull.net',
  'ovogoal.plus',
  '1max.top',
  'realfights.net',
  'overtakefans.com',
  'reddit.com',
  'scorebat.com',
];

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

function isAllowedReplayUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_REPLAY_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

async function fetchHtml(url: string, referer?: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        ...BROWSER_HEADERS,
        ...(referer ? { Referer: referer } : {}),
      },
    });
    if (!res.ok) return '';
    return await res.text();
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

function normalizeEmbedUrl(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\\u002F/gi, '/')
    .replace(/\\\//g, '/')
    .replace(/&amp;/gi, '&');

  if (!cleaned) return '';
  const withProtocol = cleaned.startsWith('//') ? `https:${cleaned}` : cleaned;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return '';
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // Normalize OK.ru watch URLs -> embed URLs
  if (host.endsWith('ok.ru')) {
    const watchMatch = path.match(/^\/video\/(\d+)/);
    if (watchMatch) return `https://ok.ru/videoembed/${watchMatch[1]}`;
    if (path.startsWith('/videoembed/')) return parsed.toString();
  }

  // Normalize VOE links -> /e/ embed URLs
  if (host.includes('voe.sx') || host.includes('voe.')) {
    const idMatch = path.match(/^\/(?:e\/)?([a-zA-Z0-9]{8,})/);
    if (idMatch) return `https://${host}/e/${idMatch[1]}`;
  }

  // Normalize Streamtape /v/ -> /e/
  if (host.includes('streamtape.')) {
    const idMatch = path.match(/^\/(?:e|v)\/([a-zA-Z0-9_-]+)/);
    if (idMatch) return `https://${host}/e/${idMatch[1]}`;
  }

  // Normalize Dailymotion watch -> embed
  if (host.includes('dailymotion.com')) {
    const dmMatch = path.match(/^\/video\/([a-zA-Z0-9]+)/);
    if (dmMatch) return `https://www.dailymotion.com/embed/video/${dmMatch[1]}`;
  }

  return parsed.toString();
}

interface HostMatch {
  provider: string;
  quality: string;
  isYouTube: boolean;
}

function classifyEmbedHost(url: string): HostMatch | null {
  let host = '';
  let path = '';
  try {
    const parsed = new URL(url);
    host = parsed.hostname.toLowerCase();
    path = parsed.pathname.toLowerCase();
  } catch {
    return null;
  }

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    return { provider: 'YouTube', quality: 'HD', isYouTube: true };
  }
  if (host.endsWith('ok.ru') && path.includes('videoembed')) {
    return { provider: 'OK.ru', quality: '1080p', isYouTube: false };
  }
  if (
    (host.includes('vk.com') || host.includes('vkvideo.ru')) &&
    path.includes('video_ext.php')
  ) {
    return { provider: 'VK Video', quality: '1080p', isYouTube: false };
  }
  if (host.includes('voe.')) {
    return { provider: 'VOE', quality: 'HD', isYouTube: false };
  }
  if (host.includes('filemoon.')) {
    return { provider: 'Filemoon', quality: 'HD', isYouTube: false };
  }
  if (host.includes('streamtape.')) {
    return { provider: 'Streamtape', quality: 'HD', isYouTube: false };
  }
  if (
    host.includes('dood.') ||
    host.includes('d000d.') ||
    host.includes('ds2play.') ||
    host.includes('doodstream.')
  ) {
    return { provider: 'DoodStream', quality: 'HD', isYouTube: false };
  }
  if (host.includes('lulustream.') || host.includes('luluvdo.')) {
    return { provider: 'LuluStream', quality: 'HD', isYouTube: false };
  }
  if (host.includes('vidmoly.')) {
    return { provider: 'Vidmoly', quality: 'HD', isYouTube: false };
  }
  if (host.includes('hglink.') || host.includes('wishfast.')) {
    return { provider: 'HGLink', quality: 'HD', isYouTube: false };
  }
  if (host.includes('fooroomtyv') || host.includes('hofoo')) {
    return { provider: 'Fooroom', quality: '1080p', isYouTube: false };
  }
  if (host.includes('streamwish.') || host.includes('alions.')) {
    return { provider: 'StreamWish', quality: 'HD', isYouTube: false };
  }
  if (host.includes('mixdrop.')) {
    return { provider: 'MixDrop', quality: 'HD', isYouTube: false };
  }
  if (host.includes('dailymotion.com') && path.includes('/embed/')) {
    return { provider: 'Dailymotion', quality: 'HD', isYouTube: false };
  }
  if (host.includes('mp4upload.')) {
    return { provider: 'Mp4Upload', quality: 'HD', isYouTube: false };
  }
  if (host.includes('upstream.to')) {
    return { provider: 'Upstream', quality: 'HD', isYouTube: false };
  }

  return null;
}

function detectSegmentLabel(contextSnippet: string): string {
  const cleanText = contextSnippet
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const patterns: Array<[RegExp, string]> = [
    [/\bpre[\s-]*match\b/i, 'Pre-Match'],
    [/\b(1st|first)\s*half\b/i, '1st Half'],
    [/\b(2nd|second)\s*half\b/i, '2nd Half'],
    [/\bextra\s*time\b/i, 'Extra Time'],
    [/\bpenalt(y|ies)\b/i, 'Penalties'],
    [/\bpost[\s-]*match\b/i, 'Post-Match'],
    [/\bcondensed\b/i, 'Condensed'],
    [/\b(quarter\s*1|1st\s*quarter|\bq1\b)\b/i, 'Q1'],
    [/\b(quarter\s*2|2nd\s*quarter|\bq2\b)\b/i, 'Q2'],
    [/\b(quarter\s*3|3rd\s*quarter|\bq3\b)\b/i, 'Q3'],
    [/\b(quarter\s*4|4th\s*quarter|\bq4\b)\b/i, 'Q4'],
    [/\bovertime\b/i, 'Overtime'],
    [/\bearly\s*prelims?\b/i, 'Early Prelims'],
    [/\bprelims?\b/i, 'Prelims'],
    [/\bmain\s*card\b/i, 'Main Card'],
    [/\bmain\s*event\b/i, 'Main Event'],
    [/\bpart\s*1\b/i, 'Part 1'],
    [/\bpart\s*2\b/i, 'Part 2'],
    [/\bpart\s*3\b/i, 'Part 3'],
    [/\bpart\s*4\b/i, 'Part 4'],
    [/\b(fp1|practice\s*1)\b/i, 'Practice 1'],
    [/\b(fp2|practice\s*2)\b/i, 'Practice 2'],
    [/\b(fp3|practice\s*3)\b/i, 'Practice 3'],
    [/\bsprint\s*qualifying\b/i, 'Sprint Qualifying'],
    [/\bsprint\b/i, 'Sprint'],
    [/\bqualifying\b/i, 'Qualifying'],
    [/\bfull\s*race\b/i, 'Full Race'],
    [/\bfull\s*game\b/i, 'Full Game'],
    [/\bfull\s*show\b/i, 'Full Show'],
    [/\bfull\s*match\b/i, 'Full Match'],
  ];

  // Inspect only the tail of the preceding HTML context closest to the embed
  const tail = cleanText.slice(-260);
  for (const [regex, label] of patterns) {
    if (regex.test(tail)) return label;
  }

  return 'Full Match';
}

function decodeBase64Blocks(html: string): string {
  const expanded: string[] = [html];
  const b64Regex = /(?:atob\(|data-embed=|data-iframe=)["']([A-Za-z0-9+/=]{28,})["']/g;
  let match: RegExpExecArray | null = b64Regex.exec(html);

  while (match !== null) {
    try {
      const decoded = Buffer.from(match[1], 'base64').toString('utf8');
      if (decoded.includes('http') || decoded.includes('<iframe')) {
        expanded.push(decoded);
      }
    } catch {
      // Ignore invalid base64 strings
    }
    match = b64Regex.exec(html);
  }

  return expanded.join('\n');
}

interface RawEmbedCandidate {
  url: string;
  segmentLabel: string;
  hostInfo: HostMatch;
}

function extractCandidatesFromHtml(html: string): RawEmbedCandidate[] {
  const searchableHtml = decodeBase64Blocks(html);
  const candidates: RawEmbedCandidate[] = [];
  const seenUrls = new Set<string>();

  const pushCandidate = (rawUrl: string, index: number) => {
    const normalized = normalizeEmbedUrl(rawUrl);
    if (!normalized || seenUrls.has(normalized)) return;

    const hostInfo = classifyEmbedHost(normalized);
    if (!hostInfo) return;

    const contextStart = Math.max(0, index - 500);
    const contextSnippet = searchableHtml.slice(contextStart, index);
    const segmentLabel = detectSegmentLabel(contextSnippet);

    seenUrls.add(normalized);
    candidates.push({
      url: normalized,
      segmentLabel,
      hostInfo,
    });
  };

  // 1. <iframe src/data-src/data-lazy-src>
  const iframeRegex =
    /<iframe\b[^>]*?(?:data-lazy-src|data-src|src)=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null = iframeRegex.exec(searchableHtml);
  while (m !== null) {
    pushCandidate(m[1], m.index);
    m = iframeRegex.exec(searchableHtml);
  }

  // 2. Interactive server tabs / buttons / links with data-url / data-src / data-embed / href
  const attrRegex =
    /<(?:button|a|div|li|option)\b[^>]*?(?:data-url|data-src|data-embed|data-link|data-video|href)=["']([^"']+)["'][^>]*>/gi;
  m = attrRegex.exec(searchableHtml);
  while (m !== null) {
    pushCandidate(m[1], m.index);
    m = attrRegex.exec(searchableHtml);
  }

  // 3. Direct embedded host URLs inside inline scripts or JSON blobs
  const directUrlRegex =
    /https?:\/\/(?:www\.)?(?:ok\.ru\/videoembed\/|vk\.com\/video_ext\.php|vkvideo\.ru\/video_ext\.php|voe\.sx\/e\/|filemoon\.[a-z]+\/e\/|streamtape\.com\/e\/|dood\.[a-z]+\/e\/|lulustream\.[a-z]+\/e\/|vidmoly\.[a-z]+\/embed-|hglink\.[a-z]+\/e\/|streamwish\.[a-z]+\/e\/|mixdrop\.[a-z]+\/e\/|dailymotion\.com\/embed\/video\/)[^\s"'<>\\]+/gi;
  m = directUrlRegex.exec(searchableHtml);
  while (m !== null) {
    pushCandidate(m[0], m.index);
    m = directUrlRegex.exec(searchableHtml);
  }

  return candidates;
}

async function resolveRedditPostHtml(redditUrl: string): Promise<string> {
  try {
    const cleanJsonUrl = `${redditUrl.replace(/\/$/, '')}.json`;
    const res = await fetch(cleanJsonUrl, { headers: BROWSER_HEADERS });
    if (!res.ok) return '';
    const json = (await res.json()) as Array<{
      data?: {
        children?: Array<{
          data?: {
            selftext_html?: string;
            body_html?: string;
            url?: string;
          };
        }>;
      };
    }>;

    const chunks: string[] = [];
    for (const listing of json) {
      for (const child of listing.data?.children || []) {
        if (child.data?.selftext_html) chunks.push(child.data.selftext_html);
        if (child.data?.body_html) chunks.push(child.data.body_html);
        if (child.data?.url && !child.data.url.includes('reddit.com')) {
          chunks.push(`<a href="${child.data.url}">${child.data.url}</a>`);
        }
      }
    }

    return chunks
      .join('\n')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&');
  } catch {
    return '';
  }
}

function buildSegments(candidates: RawEmbedCandidate[]): ReplaySegment[] {
  const hasFullMatchHost = candidates.some((c) => !c.hostInfo.isYouTube);

  // Strict Anti-Highlight Rule: Drop YouTube highlight clips whenever any full-match host exists
  const filtered = hasFullMatchHost
    ? candidates.filter((c) => !c.hostInfo.isYouTube)
    : candidates;

  const grouped = new Map<string, SportStreamSource[]>();

  for (const candidate of filtered) {
    const existingList = grouped.get(candidate.segmentLabel) || [];
    const sameProviderCount = existingList.filter(
      (s) => s.provider === candidate.hostInfo.provider
    ).length;

    const mirrorName =
      sameProviderCount > 0
        ? `${candidate.hostInfo.provider} #${sameProviderCount + 1}`
        : `${candidate.hostInfo.provider} ${candidate.hostInfo.quality}`;

    existingList.push({
      id: `${candidate.segmentLabel.toLowerCase().replace(/\s+/g, '-')}-${existingList.length + 1}`,
      name: mirrorName,
      provider: candidate.hostInfo.provider,
      embedUrl: candidate.url,
      quality: candidate.hostInfo.quality,
    });

    grouped.set(candidate.segmentLabel, existingList);
  }

  const segments: ReplaySegment[] = [];
  for (const [label, sources] of grouped.entries()) {
    segments.push({
      id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      label,
      sources,
    });
  }

  return segments;
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const targetUrl = reqUrl.searchParams.get('url')?.trim() || '';

  if (!targetUrl || !isAllowedReplayUrl(targetUrl)) {
    return new Response(
      JSON.stringify({
        error: 'Invalid or disallowed replay detail URL',
        segments: [],
        fallbackPageUrl: targetUrl,
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const now = Date.now();
  const cached = RESOLVE_CACHE.get(targetUrl);
  if (cached && cached.expiresAt > now) {
    return new Response(JSON.stringify(cached.payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=1800, stale-while-revalidate=3600',
      },
    });
  }

  const isReddit = new URL(targetUrl).hostname.includes('reddit.com');
  const html = isReddit
    ? await resolveRedditPostHtml(targetUrl)
    : await fetchHtml(targetUrl, new URL(targetUrl).origin);

  const candidates = extractCandidatesFromHtml(html);
  const segments = buildSegments(candidates);

  const payload: ResolveResponse = {
    segments,
    fallbackPageUrl: targetUrl,
  };

  RESOLVE_CACHE.set(targetUrl, {
    expiresAt: now + RESOLVE_TTL_MS,
    payload,
  });

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 's-maxage=1800, stale-while-revalidate=3600',
    },
  });
}