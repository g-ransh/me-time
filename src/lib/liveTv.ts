import { LiveTvChannel } from '../types';

const LIVE_TV_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FETCH_TIMEOUT_MS = 10_000;

interface IptvChannelRaw {
  id: string;
  name: string;
  country?: string;
  categories?: string[];
  logo?: string;
  is_nsfw?: boolean;
}

interface IptvStreamRaw {
  channel?: string | null;
  url?: string;
  quality?: string | null;
}

let cachedChannels: { expiresAt: number; data: LiveTvChannel[] } = {
  expiresAt: 0,
  data: [],
};

const ALLOWED_CATEGORIES = new Set([
  'sports',
  'news',
  'movies',
  'entertainment',
  'animation',
  'music',
  'documentary',
]);

function formatCategoryLabel(raw: string): string {
  const lower = raw.trim().toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

async function fetchJsonWithTimeout<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveTvChannels(): Promise<LiveTvChannel[]> {
  const now = Date.now();
  if (cachedChannels.expiresAt > now && cachedChannels.data.length > 0) {
    return cachedChannels.data;
  }

  const [channelsRaw, streamsRaw] = await Promise.all([
    fetchJsonWithTimeout<IptvChannelRaw[]>('https://iptv-org.github.io/api/channels.json'),
    fetchJsonWithTimeout<IptvStreamRaw[]>('https://iptv-org.github.io/api/streams.json'),
  ]);

  if (!Array.isArray(channelsRaw) || !Array.isArray(streamsRaw)) {
    return cachedChannels.data;
  }

  // Map channel ID -> best HTTPS .m3u8 stream URL
  const streamByChannelId = new Map<string, string>();
  for (const st of streamsRaw) {
    if (!st.channel || !st.url) continue;
    if (!st.url.startsWith('https://') || !st.url.includes('.m3u8')) continue;
    if (!streamByChannelId.has(st.channel)) {
      streamByChannelId.set(st.channel, st.url);
    }
  }

  const joined: LiveTvChannel[] = [];
  for (const ch of channelsRaw) {
    if (ch.is_nsfw) continue;
    const streamUrl = streamByChannelId.get(ch.id);
    if (!streamUrl) continue;

    const cleanCats = (ch.categories || [])
      .map((c) => c.trim().toLowerCase())
      .filter((c) => ALLOWED_CATEGORIES.has(c))
      .map(formatCategoryLabel);

    if (cleanCats.length === 0) continue;

    joined.push({
      id: ch.id,
      name: ch.name,
      logo: ch.logo && ch.logo.startsWith('https://') ? ch.logo : undefined,
      country: (ch.country || 'INT').toUpperCase(),
      categories: cleanCats,
      streamUrl,
    });
  }

  // Sort channels with logos first, prioritizing Sports & News, then alphabetically
  joined.sort((a, b) => {
    const aSports = a.categories.includes('Sports') ? 2 : 0;
    const bSports = b.categories.includes('Sports') ? 2 : 0;
    const aLogo = a.logo ? 1 : 0;
    const bLogo = b.logo ? 1 : 0;
    const scoreDiff = bSports + bLogo - (aSports + aLogo);
    if (scoreDiff !== 0) return scoreDiff;
    return a.name.localeCompare(b.name);
  });

  const limited = joined.slice(0, 400);
  cachedChannels = {
    expiresAt: now + LIVE_TV_CACHE_TTL_MS,
    data: limited,
  };

  return limited;
}