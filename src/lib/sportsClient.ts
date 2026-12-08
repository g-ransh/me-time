import { SportEvent, SportStreamSource, SportsSnapshot } from '../types';

const FETCH_TIMEOUT_MS = 8_000;

interface OffsideSource {
  number: number;
  name: string;
  embed_url: string;
}

interface OffsideMatch {
  slug: string;
  title: string;
  sport: string;
  league: string;
  home?: string;
  away?: string;
  home_logo?: string;
  away_logo?: string;
  poster?: string;
  starts_at: string;
  live_until?: string;
  status: 'live' | 'upcoming';
  embed_url: string | null;
  sources?: OffsideSource[];
}

interface StreamFreeItem {
  name: string;
  category: string;
  league?: string;
  stream_key: string;
  match_timestamp?: number;
  thumbnail_url?: string;
  iframe: string;
  additional_sources?: { quality?: string; url: string; live?: boolean }[];
  viewers?: number;
}

interface AuraScheduleItem {
  id?: string | number;
  title?: string;
  match?: string;
  home?: string;
  away?: string;
  homeTeam?: string;
  awayTeam?: string;
  sport?: string;
  category?: string;
  league?: string;
  tournament?: string;
  status?: string;
  isLive?: boolean;
  startTime?: string;
  starts_at?: string;
  poster?: string;
  thumbnail?: string;
  iframeUrl?: string;
  embedCode?: string;
  watchUrl?: string;
}

function normalizeSportLabel(raw?: string): string {
  if (!raw) return 'Other';
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'soccer' || cleaned === 'football' || cleaned.includes('premier') || cleaned.includes('uefa')) {
    return 'Football';
  }
  if (cleaned.includes('american football') || cleaned === 'nfl') return 'American Football';
  if (cleaned.includes('basket') || cleaned === 'nba') return 'Basketball';
  if (cleaned.includes('wrestl') || cleaned === 'wwe' || cleaned === 'aew') return 'Wrestling';
  if (cleaned === 'combat' || cleaned === 'mma' || cleaned === 'ufc' || cleaned === 'boxing') return 'Combat Sports';
  if (cleaned.includes('motor') || cleaned === 'racing' || cleaned === 'f1') return 'Motorsport';
  if (cleaned.includes('cricket')) return 'Cricket';
  if (cleaned.includes('baseball') || cleaned === 'mlb') return 'Baseball';
  if (cleaned.includes('hockey') || cleaned === 'nhl') return 'Hockey';
  if (cleaned.includes('tennis')) return 'Tennis';
  return raw.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildMatchKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\b(vs\.?|v\.?|at|@)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function extractIframeSrc(embedCode?: string): string | null {
  if (!embedCode) return null;
  const match = embedCode.match(/src=["']([^"']+)["']/i);
  return match ? match[1] : null;
}

async function fetchJson<T>(url: string): Promise<T | null> {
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

export async function fetchPublicSportsDirect(): Promise<SportsSnapshot> {
  const [offsideRes, streamFreeRes, auraRes] = await Promise.allSettled([
    fetchJson<{ matches?: OffsideMatch[] }>('https://offside.st/api/v1/public/matches'),
    fetchJson<{ streams?: StreamFreeItem[] }>('https://streamfree.top/api/v1/streams'),
    fetchJson<AuraScheduleItem[] | { schedule?: AuraScheduleItem[]; matches?: AuraScheduleItem[] }>(
      'https://aurasports.xyz/api/schedule'
    ),
  ]);

  const combined: SportEvent[] = [];

  if (offsideRes.status === 'fulfilled' && offsideRes.value?.matches) {
    for (const m of offsideRes.value.matches) {
      const sources: SportStreamSource[] = [];
      if (m.sources && m.sources.length > 0) {
        m.sources.forEach((s) => {
          if (s.embed_url) {
            sources.push({
              id: `offside-${m.slug}-${s.number}`,
              provider: 'offside',
              name: `Offside · ${s.name || `Stream ${s.number}`}`,
              quality: 'HD',
              embedUrl: s.embed_url,
              isLive: m.status === 'live',
            });
          }
        });
      } else if (m.embed_url) {
        sources.push({
          id: `offside-${m.slug}-1`,
          provider: 'offside',
          name: 'Offside · Main',
          quality: 'HD',
          embedUrl: m.embed_url,
          isLive: m.status === 'live',
        });
      }

      combined.push({
        id: `offside-${m.slug}`,
        matchKey: buildMatchKey(m.title),
        title: m.title,
        sport: normalizeSportLabel(m.sport),
        league: m.league || 'Live Sports',
        homeTeam: m.home,
        awayTeam: m.away,
        homeLogo: m.home_logo,
        awayLogo: m.away_logo,
        posterUrl: m.poster,
        startsAt: m.starts_at,
        liveUntil: m.live_until,
        isLive: m.status === 'live',
        sources,
      });
    }
  }

  if (streamFreeRes.status === 'fulfilled' && streamFreeRes.value?.streams) {
    for (const s of streamFreeRes.value.streams) {
      const sources: SportStreamSource[] = [];
      if (s.iframe) {
        sources.push({
          id: `streamfree-${s.stream_key}-main`,
          provider: 'streamfree',
          name: 'StreamFree · Main',
          quality: 'FHD',
          embedUrl: s.iframe,
          isLive: true,
        });
      }
      (s.additional_sources || []).forEach((alt, idx) => {
        if (alt.url) {
          sources.push({
            id: `streamfree-${s.stream_key}-alt-${idx + 1}`,
            provider: 'streamfree',
            name: `StreamFree · Alt ${idx + 1}`,
            quality: alt.quality || 'HD',
            embedUrl: alt.url,
            isLive: alt.live ?? true,
          });
        }
      });

      combined.push({
        id: `streamfree-${s.stream_key}`,
        matchKey: buildMatchKey(s.name),
        title: s.name,
        sport: normalizeSportLabel(s.category),
        league: s.league || 'Live Stream',
        posterUrl: s.thumbnail_url,
        startsAt: s.match_timestamp
          ? new Date(s.match_timestamp * 1000).toISOString()
          : new Date().toISOString(),
        isLive: true,
        viewers: s.viewers,
        sources,
      });
    }
  }

  if (auraRes.status === 'fulfilled' && auraRes.value) {
    const list = Array.isArray(auraRes.value)
      ? auraRes.value
      : auraRes.value.schedule || auraRes.value.matches || [];

    list.forEach((item, idx) => {
      const title =
        item.title ||
        item.match ||
        (item.home && item.away ? `${item.home} vs ${item.away}` : null) ||
        (item.homeTeam && item.awayTeam ? `${item.homeTeam} vs ${item.awayTeam}` : null);
      if (!title) return;

      const url = item.iframeUrl || extractIframeSrc(item.embedCode) || item.watchUrl;
      const isLive = Boolean(item.isLive || item.status?.toLowerCase() === 'live');
      const sources: SportStreamSource[] = url
        ? [
            {
              id: `aura-${item.id ?? idx}-1`,
              provider: 'aurasports',
              name: 'AURA Sports · HD',
              quality: 'HD',
              embedUrl: url,
              isLive,
            },
          ]
        : [];

      combined.push({
        id: `aura-${item.id ?? idx}`,
        matchKey: buildMatchKey(title),
        title,
        sport: normalizeSportLabel(item.sport || item.category),
        league: item.league || item.tournament || 'AURA Live',
        homeTeam: item.home || item.homeTeam,
        awayTeam: item.away || item.awayTeam,
        posterUrl: item.poster || item.thumbnail,
        startsAt: item.starts_at || item.startTime || new Date().toISOString(),
        isLive,
        sources,
      });
    });
  }

  const map = new Map<string, SportEvent>();
  for (const ev of combined) {
    const key = ev.matchKey || ev.id;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...ev, sources: [...ev.sources] });
    } else {
      const seenUrls = new Set(existing.sources.map((s) => s.embedUrl));
      for (const src of ev.sources) {
        if (!seenUrls.has(src.embedUrl)) {
          existing.sources.push(src);
          seenUrls.add(src.embedUrl);
        }
      }
      existing.isLive = existing.isLive || ev.isLive;
      if (!existing.posterUrl && ev.posterUrl) existing.posterUrl = ev.posterUrl;
      if (!existing.homeLogo && ev.homeLogo) existing.homeLogo = ev.homeLogo;
      if (!existing.awayLogo && ev.awayLogo) existing.awayLogo = ev.awayLogo;
    }
  }

  const events = Array.from(map.values()).sort((a, b) => {
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
  });

  const liveEvents = events.filter((e) => e.isLive);
  const categorySet = new Set<string>(['Football', 'Basketball', 'Wrestling', 'Combat Sports', 'Motorsport', 'Cricket']);
  events.forEach((e) => {
    if (e.sport) categorySet.add(e.sport);
  });

  return {
    events,
    liveEvents,
    categories: Array.from(categorySet),
    updatedAt: new Date().toISOString(),
  };
}