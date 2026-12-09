export interface SportStreamSource {
  id: string;
  name: string;
  provider: string;
  embedUrl: string;
  quality?: string;
}

export interface ReplaySegment {
  id: string;
  label: string;
  sources: SportStreamSource[];
}

export type ReplaySport =
  | 'Football'
  | 'Basketball'
  | 'American Football'
  | 'MMA'
  | 'Wrestling'
  | 'Motorsport'
  | 'Cricket'
  | 'Hockey'
  | 'Other';

export interface SportReplayItem {
  id: string;
  title: string;
  sport: ReplaySport;
  league: string;
  format: 'full-match' | 'highlights';
  thumbnailUrl: string;
  detailUrl: string;
  sourceSite: string;
  publishedAt: string;
  score?: string;
  segments?: ReplaySegment[];
}

interface ReplaysIndexResponse {
  items: SportReplayItem[];
  sport: string;
  type: 'full-match' | 'highlights';
  cachedAt: string;
}

interface CacheEntry {
  expiresAt: number;
  payload: ReplaysIndexResponse;
}

const INDEX_CACHE = new Map<string, CacheEntry>();
const INDEX_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ADAPTER_TIMEOUT_MS = 7000;

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = ADAPTER_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        ...BROWSER_HEADERS,
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#8217;|&#039;|&apos;/gi, "'")
    .replace(/&#8220;|&#8221;|&quot;/gi, '"')
    .replace(/&#038;|&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_match, dec: string) => String.fromCharCode(Number(dec)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrl(raw: string, baseUrl: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return '';
  }
}

function createStableId(prefix: string, input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return `${prefix}-${Math.abs(hash).toString(36)}`;
}

function detectSport(title: string, hint?: ReplaySport): ReplaySport {
  const lower = title.toLowerCase();
  if (
    /\b(ufc|bellator|pfl|one championship|boxing|fight night|vs\.?\s+.*round|cage warriors|rizin|bkfc)\b/.test(
      lower
    )
  ) {
    return 'MMA';
  }
  if (
    /\b(wwe|aew|raw|smackdown|nxt|wrestlemania|summerslam|royal rumble|dynamite|collision|tna|njpw)\b/.test(
      lower
    )
  ) {
    return 'Wrestling';
  }
  if (
    /\b(f1|formula 1|formula one|grand prix|motogp|moto2|moto3|nascar|indycar|wec|le mans|wrc|qualifying|sprint race)\b/.test(
      lower
    )
  ) {
    return 'Motorsport';
  }
  if (
    /\b(nba|ncaa basketball|euroleague|wnba|lakers|celtics|warriors|knicks|nuggets|bucks|suns|mavericks|cavaliers|thunder)\b/.test(
      lower
    )
  ) {
    return 'Basketball';
  }
  if (
    /\b(nfl|super bowl|college football|ncaa football|touchdown|chiefs|eagles|cowboys|49ers|ravens|bills|lions|packers)\b/.test(
      lower
    )
  ) {
    return 'American Football';
  }
  if (/\b(nhl|stanley cup|ice hockey|hockey)\b/.test(lower)) {
    return 'Hockey';
  }
  if (/\b(cricket|ipl|t20|odi|test match|ashes|big bash)\b/.test(lower)) {
    return 'Cricket';
  }
  if (
    /\b(premier league|champions league|europa league|conference league|la liga|serie a|bundesliga|ligue 1|fa cup|carabao cup|efl|mls|world cup|euro 20|copa america|nations league|eredivisie|liga portugal)\b/.test(
      lower
    )
  ) {
    return 'Football';
  }
  return hint || 'Other';
}

function detectLeague(title: string, sport: ReplaySport): string {
  const lower = title.toLowerCase();

  const leagueMatchers: Array<[RegExp, string]> = [
    [/\b(uefa champions league|champions league|ucl)\b/, 'UEFA Champions League'],
    [/\b(uefa europa league|europa league|uel)\b/, 'UEFA Europa League'],
    [/\b(conference league|uecl)\b/, 'UEFA Conference League'],
    [/\b(premier league|epl)\b/, 'Premier League'],
    [/\b(la liga|laliga)\b/, 'La Liga'],
    [/\b(serie a)\b/, 'Serie A'],
    [/\b(bundesliga)\b/, 'Bundesliga'],
    [/\b(ligue 1)\b/, 'Ligue 1'],
    [/\b(fa cup)\b/, 'FA Cup'],
    [/\b(carabao cup|efl cup)\b/, 'Carabao Cup'],
    [/\b(mls|major league soccer)\b/, 'MLS'],
    [/\b(world cup)\b/, 'FIFA World Cup'],
    [/\b(nations league)\b/, 'UEFA Nations League'],
    [/\b(nba)\b/, 'NBA'],
    [/\b(euroleague)\b/, 'EuroLeague'],
    [/\b(ncaa)\b/, 'NCAA'],
    [/\b(nfl)\b/, 'NFL'],
    [/\b(super bowl)\b/, 'NFL Super Bowl'],
    [/\b(ufc)\b/, 'UFC'],
    [/\b(pfl)\b/, 'PFL'],
    [/\b(bellator)\b/, 'Bellator'],
    [/\b(one championship|one friday fights)\b/, 'ONE Championship'],
    [/\b(boxing)\b/, 'Boxing'],
    [/\b(wwe|raw|smackdown|nxt|wrestlemania|summerslam|royal rumble)\b/, 'WWE'],
    [/\b(aew|dynamite|collision|rampage)\b/, 'AEW'],
    [/\b(f1|formula 1|formula one|grand prix)\b/, 'Formula 1'],
    [/\b(motogp|moto2|moto3)\b/, 'MotoGP'],
    [/\b(nascar)\b/, 'NASCAR'],
    [/\b(indycar)\b/, 'IndyCar'],
    [/\b(nhl)\b/, 'NHL'],
    [/\b(ipl)\b/, 'IPL'],
  ];

  for (const [pattern, label] of leagueMatchers) {
    if (pattern.test(lower)) return label;
  }

  const defaults: Record<ReplaySport, string> = {
    Football: 'Football',
    Basketball: 'NBA',
    'American Football': 'NFL',
    MMA: 'MMA',
    Wrestling: 'Pro Wrestling',
    Motorsport: 'Motorsport',
    Cricket: 'Cricket',
    Hockey: 'NHL',
    Other: 'Sports',
  };

  return defaults[sport];
}

function extractScore(title: string): string | undefined {
  const match = title.match(/\b(\d{1,2})\s*[-:]\s*(\d{1,2})\b/);
  if (!match) return undefined;
  return `${match[1]} - ${match[2]}`;
}

function cleanReplayTitle(rawTitle: string): string {
  return decodeHtmlEntities(rawTitle)
    .replace(/\[(?:full\s*match|full\s*show|full\s*race|1080p|720p|4k|60fps|english|hd)\]/gi, '')
    .replace(/\b(full match replay|full game replay|full race replay|watch online free)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isHighlightOnlyTitle(title: string): boolean {
  const lower = title.toLowerCase();
  const hasHighlightWord = /\b(highlights?|extended highlights|all goals|mini match|recap)\b/.test(
    lower
  );
  const hasFullWord = /\b(full match|full game|full race|full event|full show|1st half|2nd half|main card)\b/.test(
    lower
  );
  return hasHighlightWord && !hasFullWord;
}

interface WPPost {
  id: number;
  date_gmt?: string;
  date?: string;
  link: string;
  title?: { rendered?: string };
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string }>;
  };
}

function parseGenericHtmlCards(
  html: string,
  baseUrl: string,
  sourceSite: string,
  defaultSport: ReplaySport
): SportReplayItem[] {
  const items: SportReplayItem[] = [];
  const seenUrls = new Set<string>();

  const articleRegex = /<article\b[\s\S]*?<\/article>/gi;
  const blocks = html.match(articleRegex) || [];

  for (const block of blocks) {
    const linkMatch =
      block.match(/<h[1-4][^>]*>[\s\S]*?<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i) ||
      block.match(/<a[^>]+href=["']([^"']+)["'][^>]+title=["']([^"']+)["']/i);

    if (!linkMatch) continue;

    const detailUrl = normalizeUrl(linkMatch[1], baseUrl);
    const title = cleanReplayTitle(linkMatch[2]);

    if (!detailUrl || !title || title.length < 6 || seenUrls.has(detailUrl)) continue;
    if (isHighlightOnlyTitle(title)) continue;

    const imgMatch = block.match(
      /<img[^>]+(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i
    );
    const thumbnailUrl = imgMatch ? normalizeUrl(imgMatch[1], baseUrl) : '';

    const timeMatch = block.match(/<time[^>]+datetime=["']([^"']+)["']/i);
    const publishedAt = timeMatch ? timeMatch[1] : new Date().toISOString();

    const sport = detectSport(title, defaultSport);
    const league = detectLeague(title, sport);

    seenUrls.add(detailUrl);
    items.push({
      id: createStableId(sourceSite.toLowerCase(), detailUrl),
      title,
      sport,
      league,
      format: 'full-match',
      thumbnailUrl,
      detailUrl,
      sourceSite,
      publishedAt,
      score: extractScore(title),
    });

    if (items.length >= 24) break;
  }

  return items;
}

async function fetchWordPressOrHtmlAdapter(
  baseUrl: string,
  sourceSite: string,
  defaultSport: ReplaySport
): Promise<SportReplayItem[]> {
  // Attempt WP REST API first for structured JSON + featured images
  try {
    const wpUrl = `${baseUrl.replace(/\/$/, '')}/wp-json/wp/v2/posts?per_page=25&_embed=wp:featuredmedia`;
    const wpRes = await fetchWithTimeout(wpUrl, {
      headers: { Accept: 'application/json' },
    });

    if (wpRes.ok) {
      const contentType = wpRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const posts = (await wpRes.json()) as WPPost[];
        if (Array.isArray(posts) && posts.length > 0) {
          const mapped: SportReplayItem[] = [];
          for (const post of posts) {
            const rawTitle = post.title?.rendered || '';
            const title = cleanReplayTitle(rawTitle);
            const detailUrl = normalizeUrl(post.link || '', baseUrl);
            if (!title || !detailUrl || isHighlightOnlyTitle(title)) continue;

            const thumb =
              post._embedded?.['wp:featuredmedia']?.[0]?.source_url || '';
            const sport = detectSport(title, defaultSport);
            const league = detectLeague(title, sport);

            mapped.push({
              id: createStableId(sourceSite.toLowerCase(), detailUrl),
              title,
              sport,
              league,
              format: 'full-match',
              thumbnailUrl: thumb ? normalizeUrl(thumb, baseUrl) : '',
              detailUrl,
              sourceSite,
              publishedAt: post.date_gmt || post.date || new Date().toISOString(),
              score: extractScore(title),
            });
          }
          if (mapped.length > 0) return mapped;
        }
      }
    }
  } catch {
    // Fall through to HTML listing parser
  }

  // HTML listing parser for custom PHP/DLE templates or WP sites with /wp-json disabled
  const htmlRes = await fetchWithTimeout(baseUrl);
  if (!htmlRes.ok) return [];
  const html = await htmlRes.text();
  return parseGenericHtmlCards(html, baseUrl, sourceSite, defaultSport);
}

interface RedditListing {
  data?: {
    children?: Array<{
      data?: {
        id: string;
        title: string;
        url: string;
        permalink: string;
        created_utc: number;
        thumbnail?: string;
        preview?: {
          images?: Array<{
            source?: { url?: string };
          }>;
        };
      };
    }>;
  };
}

async function fetchRedditReplayAdapter(
  subreddit: 'footballhighlights' | 'MotorsportsReplays',
  defaultSport: ReplaySport,
  limit: number
): Promise<SportReplayItem[]> {
  const endpoint = `https://www.reddit.com/r/${subreddit}/new.json?limit=${limit}`;
  const res = await fetchWithTimeout(endpoint, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];

  const json = (await res.json()) as RedditListing;
  const children = json.data?.children || [];
  const items: SportReplayItem[] = [];

  for (const child of children) {
    const post = child.data;
    if (!post?.title) continue;

    const rawTitle = decodeHtmlEntities(post.title);
    const lower = rawTitle.toLowerCase();

    // Skip requests, discussions, or highlight-only threads
    if (/^\[?request\]?/i.test(rawTitle) || isHighlightOnlyTitle(rawTitle)) continue;

    if (subreddit === 'footballhighlights') {
      const hasFullTag =
        /\[full\s*match\]|\bfull\s*match\b|\b1st\s*half\b|\b2nd\s*half\b/i.test(lower);
      if (!hasFullTag) continue;
    }

    const title = cleanReplayTitle(rawTitle);
    if (!title || title.length < 6) continue;

    const permalinkUrl = `https://www.reddit.com${post.permalink}`;
    const externalUrl =
      post.url && !post.url.includes('reddit.com') && !post.url.includes('redd.it')
        ? post.url
        : permalinkUrl;

    const previewImg = post.preview?.images?.[0]?.source?.url
      ? decodeHtmlEntities(post.preview.images[0].source.url)
      : '';
    const validThumb =
      previewImg ||
      (post.thumbnail && post.thumbnail.startsWith('http') ? post.thumbnail : '');

    const sport = detectSport(title, defaultSport);
    const league = detectLeague(title, sport);

    items.push({
      id: createStableId(`reddit-${subreddit}`, post.id),
      title,
      sport,
      league,
      format: 'full-match',
      thumbnailUrl: validThumb,
      detailUrl: externalUrl,
      sourceSite: `r/${subreddit}`,
      publishedAt: new Date(post.created_utc * 1000).toISOString(),
      score: extractScore(title),
    });
  }

  return items;
}

interface ScoreBatVideo {
  title?: string;
  embed?: string;
}

interface ScoreBatItem {
  title?: string;
  competition?: string;
  thumbnail?: string;
  date?: string;
  url?: string;
  videos?: ScoreBatVideo[];
}

async function fetchScoreBatHighlights(): Promise<SportReplayItem[]> {
  const res = await fetchWithTimeout('https://www.scorebat.com/video-api/v3/', {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];

  const data = (await res.json()) as { response?: ScoreBatItem[] };
  const list = Array.isArray(data.response) ? data.response : [];
  const items: SportReplayItem[] = [];

  for (const entry of list.slice(0, 48)) {
    const title = cleanReplayTitle(entry.title || '');
    if (!title) continue;

    const sources: SportStreamSource[] = [];
    for (const [idx, video] of (entry.videos || []).entries()) {
      const iframeMatch = (video.embed || '').match(/src=["']([^"']+)["']/i);
      if (iframeMatch?.[1]) {
        sources.push({
          id: `sb-${idx}`,
          name: video.title || `Highlights ${idx + 1}`,
          provider: 'ScoreBat',
          embedUrl: iframeMatch[1],
          quality: 'HD',
        });
      }
    }

    if (sources.length === 0) continue;

    const league = entry.competition
      ? decodeHtmlEntities(entry.competition)
      : detectLeague(title, 'Football');

    items.push({
      id: createStableId('scorebat', `${title}-${entry.date || ''}`),
      title,
      sport: 'Football',
      league,
      format: 'highlights',
      thumbnailUrl: entry.thumbnail || '',
      detailUrl: entry.url || 'https://www.scorebat.com/',
      sourceSite: 'ScoreBat',
      publishedAt: entry.date || new Date().toISOString(),
      score: extractScore(title),
      segments: [
        {
          id: 'highlights',
          label: 'Highlights',
          sources,
        },
      ],
    });
  }

  return items;
}

function normalizeSportParam(raw: string | null): string {
  return (raw || 'all').trim().toLowerCase();
}

function matchesSportFilter(itemSport: ReplaySport, filterParam: string): boolean {
  if (!filterParam || filterParam === 'all') return true;
  const normalizedItem = itemSport.toLowerCase().replace(/\s+/g, '-');
  if (filterParam === 'nfl') return normalizedItem === 'american-football';
  if (filterParam === 'f1' || filterParam === 'racing') return normalizedItem === 'motorsport';
  return normalizedItem === filterParam;
}

function deduplicateReplays(items: SportReplayItem[]): SportReplayItem[] {
  const map = new Map<string, SportReplayItem>();

  for (const item of items) {
    const normalizedTitle = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    const dayBucket = item.publishedAt.slice(0, 10);
    const key = `${item.sport}:${normalizedTitle}:${dayBucket}`;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
      continue;
    }

    // Prefer entries with a valid thumbnail or direct dedicated replay site over Reddit self-links
    const existingScore =
      (existing.thumbnailUrl ? 2 : 0) + (existing.detailUrl.includes('reddit.com') ? 0 : 2);
    const candidateScore =
      (item.thumbnailUrl ? 2 : 0) + (item.detailUrl.includes('reddit.com') ? 0 : 2);

    if (candidateScore > existingScore) {
      map.set(key, {
        ...item,
        thumbnailUrl: item.thumbnailUrl || existing.thumbnailUrl,
      });
    } else if (!existing.thumbnailUrl && item.thumbnailUrl) {
      map.set(key, { ...existing, thumbnailUrl: item.thumbnailUrl });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const sportParam = normalizeSportParam(url.searchParams.get('sport'));
  const typeParam =
    url.searchParams.get('type') === 'highlights' ? 'highlights' : 'full-match';

  const cacheKey = `${typeParam}:${sportParam}`;
  const now = Date.now();
  const cached = INDEX_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return new Response(JSON.stringify(cached.payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=600, stale-while-revalidate=1200',
      },
    });
  }

  let items: SportReplayItem[] = [];

  if (typeParam === 'highlights') {
    const highlights = await fetchScoreBatHighlights();
    items = highlights.filter((item) => matchesSportFilter(item.sport, sportParam));
  } else {
    const settled = await Promise.allSettled([
      fetchWordPressOrHtmlAdapter('https://www.fullreplays.com', 'FullReplays', 'Football'),
      fetchWordPressOrHtmlAdapter('https://footyfull.com', 'FootyFull', 'Football'),
      fetchRedditReplayAdapter('footballhighlights', 'Football', 40),
      fetchWordPressOrHtmlAdapter(
        'https://basketball-video.com',
        'Basketball-Video',
        'Basketball'
      ),
      fetchWordPressOrHtmlAdapter('https://nfl-video.com', 'NFL-Video', 'American Football'),
      fetchWordPressOrHtmlAdapter(
        'https://fullfightreplays.com',
        'FullFightReplays',
        'MMA'
      ),
      fetchWordPressOrHtmlAdapter(
        'https://watchwrestlingup.org',
        'WatchWrestling',
        'Wrestling'
      ),
      fetchWordPressOrHtmlAdapter(
        'https://allthebestfights.com',
        'AllTheBestFights',
        'MMA'
      ),
      fetchWordPressOrHtmlAdapter('https://fullraces.com', 'FullRaces', 'Motorsport'),
      fetchWordPressOrHtmlAdapter(
        'https://fullmatchsports.cc',
        'FullMatchSports',
        'Motorsport'
      ),
      fetchRedditReplayAdapter('MotorsportsReplays', 'Motorsport', 30),
    ]);

    const combined: SportReplayItem[] = [];
    for (const result of settled) {
      if (result.status === 'fulfilled' && Array.isArray(result.value)) {
        combined.push(...result.value);
      }
    }

    items = deduplicateReplays(combined).filter((item) =>
      matchesSportFilter(item.sport, sportParam)
    );
  }

  const payload: ReplaysIndexResponse = {
    items,
    sport: sportParam,
    type: typeParam,
    cachedAt: new Date().toISOString(),
  };

  INDEX_CACHE.set(cacheKey, {
    expiresAt: now + INDEX_TTL_MS,
    payload,
  });

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 's-maxage=600, stale-while-revalidate=1200',
    },
  });
}