interface WpPost {
  id: number;
  date: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
  _embedded?: {
    'wp:featuredmedia'?: { source_url?: string }[];
    'wp:term'?: { name?: string }[][];
  };
}

const REPLAY_SOURCES = [
  { site: 'FullReplays', sport: 'Football', url: 'https://www.fullreplays.com/wp-json/wp/v2/posts?per_page=15&_embed' },
  { site: 'FootyFull', sport: 'Football', url: 'https://footyfull.com/wp-json/wp/v2/posts?per_page=15&_embed' },
  { site: 'Basketball-Video', sport: 'Basketball', url: 'https://basketball-video.com/wp-json/wp/v2/posts?per_page=15&_embed' },
  { site: 'NFL-Video', sport: 'American Football', url: 'https://nfl-video.com/wp-json/wp/v2/posts?per_page=12&_embed' },
  { site: 'WatchWrestlingUp', sport: 'Wrestling', url: 'https://watchwrestlingup.org/wp-json/wp/v2/posts?per_page=15&_embed' },
  { site: 'AllTheBestFights', sport: 'MMA', url: 'https://www.allthebestfights.com/wp-json/wp/v2/posts?per_page=15&_embed' },
  { site: 'FullMatchSports', sport: 'Motorsport', url: 'https://fullmatchsports.cc/wp-json/wp/v2/posts?per_page=15&_embed' },
];

function decodeEntities(str: string): string {
  return str
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, '–')
    .replace(/&#038;|&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/<[^>]*>/g, '')
    .trim();
}

function extractEmbedUrls(html: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const iframeRegex = /<iframe[^>]+(?:data-src|src)=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null = iframeRegex.exec(html);
  while (m !== null) {
    let url = m[1].trim();
    if (url.startsWith('//')) url = `https:${url}`;
    if (
      url.startsWith('http') &&
      !url.includes('facebook.com') &&
      !url.includes('twitter.com') &&
      !url.includes('googletagmanager') &&
      !seen.has(url)
    ) {
      seen.add(url);
      urls.push(url);
    }
    m = iframeRegex.exec(html);
  }

  const hostRegex =
    /https?:\/\/(?:www\.)?(?:ok\.ru\/videoembed\/[a-zA-Z0-9_-]+|streamtape\.com\/e\/[a-zA-Z0-9_-]+|filemoon\.[a-z]+\/e\/[a-zA-Z0-9_-]+|dood\.[a-z]+\/e\/[a-zA-Z0-9_-]+|youtube\.com\/embed\/[a-zA-Z0-9_-]+)/gi;
  let hm: RegExpExecArray | null = hostRegex.exec(html);
  while (hm !== null) {
    if (!seen.has(hm[0])) {
      seen.add(hm[0]);
      urls.push(hm[0]);
    }
    hm = hostRegex.exec(html);
  }

  return urls;
}

function extractFallbackThumb(html: string): string {
  const img = html.match(/<img[^>]+(?:data-src|src)=["']([^"']+)["']/i);
  if (!img) return '';
  return img[1].startsWith('//') ? `https:${img[1]}` : img[1];
}

export async function GET(): Promise<Response> {
  const results = await Promise.allSettled(
    REPLAY_SOURCES.map(async (src) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7500);
      try {
        const r = await fetch(src.url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Accept: 'application/json',
          },
        });
        if (!r.ok) return [];
        const posts = (await r.json()) as WpPost[];
        if (!Array.isArray(posts)) return [];

        return posts
          .map((post) => {
            const title = decodeEntities(post.title?.rendered || '');
            const html = post.content?.rendered || '';
            const embedUrls = extractEmbedUrls(html);
            if (!title || embedUrls.length === 0) return null;

            const thumb =
              post._embedded?.['wp:featuredmedia']?.[0]?.source_url ||
              extractFallbackThumb(html);
            const league = decodeEntities(
              post._embedded?.['wp:term']?.[0]?.[0]?.name || src.site
            );

            return {
              id: `${src.site.toLowerCase()}-${post.id}`,
              title,
              competition: league,
              sport: src.sport,
              thumbnailUrl: thumb,
              embedUrls,
              publishedAt: post.date || new Date().toISOString(),
              site: src.site,
            };
          })
          .filter(Boolean);
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const items = results
    .filter((r): r is PromiseFulfilledResult<unknown[]> => r.status === 'fulfilled')
    .flatMap((r) => r.value);

  return new Response(JSON.stringify({ replays: items }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 's-maxage=300, stale-while-revalidate=600',
    },
  });
}