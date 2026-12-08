import { EventEmitter } from 'events';
import { env } from '../config/env.config';
import { SportEvent, SportStreamSource, SportsSnapshot } from '../types';

const CACHE_TTL_MS = 30_000;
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
  has_stream: boolean;
  embed_url: string | null;
  sources?: OffsideSource[];
}

interface OffsideResponse {
  matches?: OffsideMatch[];
}

interface StreamFreeAdditionalSource {
  quality?: string;
  url: string;
  live?: boolean;
}

interface StreamFreeItem {
  name: string;
  category: string;
  league?: string;
  stream_key: string;
  match_timestamp?: number;
  thumbnail_url?: string;
  iframe: string;
  additional_sources?: StreamFreeAdditionalSource[];
  viewers?: number;
}

interface StreamFreeResponse {
  streams?: StreamFreeItem[];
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

interface DaddyChannel {
  channel_name: string;
  channel_id: string;
  logo_url?: string;
}

interface DaddyEvent {
  time?: string;
  event: string;
  channels?: DaddyChannel[];
  channels2?: DaddyChannel[];
}

interface DaddyScheduleResponse {
  success?: boolean;
  data?: Record<string, Record<string, DaddyEvent[]>>;
}

function normalizeSportLabel(raw?: string): string {
  if (!raw) return 'Other';
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'soccer' || cleaned === 'football' || cleaned.includes('premier') || cleaned.includes('uefa')) {
    return 'Football';
  }
  if (cleaned.includes('american football') || cleaned === 'nfl') {
    return 'American Football';
  }
  if (cleaned.includes('basket') || cleaned === 'nba') {
    return 'Basketball';
  }
  if (cleaned.includes('wrestl') || cleaned === 'wwe' || cleaned === 'aew') {
    return 'Wrestling';
  }
  if (cleaned === 'combat' || cleaned === 'mma' || cleaned === 'ufc' || cleaned === 'boxing') {
    return 'Combat Sports';
  }
  if (cleaned.includes('motor') || cleaned === 'racing' || cleaned === 'f1') {
    return 'Motorsport';
  }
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

async function fetchJsonWithTimeout<T>(url: string, headers: Record<string, string> = {}): Promise<{ status: number; etag: string | null; data: T | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    const etag = res.headers.get('etag');
    if (res.status === 304) {
      return { status: 304, etag, data: null };
    }
    if (!res.ok) {
      return { status: res.status, etag, data: null };
    }
    const data = (await res.json()) as T;
    return { status: res.status, etag, data };
  } catch {
    return { status: 0, etag: null, data: null };
  } finally {
    clearTimeout(timeout);
  }
}

class SportsAggregatorService extends EventEmitter {
  private snapshot: SportsSnapshot = {
    events: [],
    liveEvents: [],
    categories: ['Football', 'Basketball', 'Wrestling', 'Combat Sports', 'Motorsport', 'Cricket'],
    updatedAt: new Date(0).toISOString(),
  };

  private lastFetchAt = 0;
  private offsideEtag: string | null = null;
  private offsideCachedEvents: SportEvent[] = [];
  private refreshTimer: ReturnType<typeof setInterval> | null = null;
  private inFlight: Promise<SportsSnapshot> | null = null;

  public startBackgroundSync(): void {
    if (this.refreshTimer) return;
    void this.refreshNow();
    this.refreshTimer = setInterval(() => {
      void this.refreshNow();
    }, CACHE_TTL_MS);
  }

  public async getSnapshot(): Promise<SportsSnapshot> {
    if (Date.now() - this.lastFetchAt < CACHE_TTL_MS && this.snapshot.events.length > 0) {
      return this.snapshot;
    }
    return this.refreshNow();
  }

  public async refreshNow(): Promise<SportsSnapshot> {
    if (this.inFlight) return this.inFlight;

    this.inFlight = (async () => {
      try {
        const [offsideRes, streamFreeRes, auraRes, daddyRes] = await Promise.allSettled([
          this.fetchOffside(),
          this.fetchStreamFree(),
          this.fetchAuraSports(),
          this.fetchDaddyLive(),
        ]);

        const combined: SportEvent[] = [
          ...(offsideRes.status === 'fulfilled' ? offsideRes.value : []),
          ...(streamFreeRes.status === 'fulfilled' ? streamFreeRes.value : []),
          ...(auraRes.status === 'fulfilled' ? auraRes.value : []),
          ...(daddyRes.status === 'fulfilled' ? daddyRes.value : []),
        ];

        const merged = this.deduplicateEvents(combined);
        const liveEvents = merged.filter((e) => e.isLive);
        const categorySet = new Set<string>(['Football', 'Basketball', 'Wrestling', 'Combat Sports', 'Motorsport', 'Cricket']);
        merged.forEach((e) => {
          if (e.sport) categorySet.add(e.sport);
        });

        const nextSnapshot: SportsSnapshot = {
          events: merged,
          liveEvents,
          categories: Array.from(categorySet),
          updatedAt: new Date().toISOString(),
        };

        const prevFingerprint = JSON.stringify(
          this.snapshot.events.map((e) => `${e.id}:${e.isLive}:${e.sources.length}`)
        );
        const nextFingerprint = JSON.stringify(
          nextSnapshot.events.map((e) => `${e.id}:${e.isLive}:${e.sources.length}`)
        );

        this.snapshot = nextSnapshot;
        this.lastFetchAt = Date.now();

        if (prevFingerprint !== nextFingerprint) {
          this.emit('update', this.snapshot);
        }

        return this.snapshot;
      } finally {
        this.inFlight = null;
      }
    })();

    return this.inFlight;
  }

  private async fetchOffside(): Promise<SportEvent[]> {
    const headers: Record<string, string> = this.offsideEtag
      ? { 'If-None-Match': this.offsideEtag }
      : {};
    const res = await fetchJsonWithTimeout<OffsideResponse>(
      `${env.OFFSIDE_BASE_URL}/matches`,
      headers
    );

    if (res.status === 304) {
      return this.offsideCachedEvents;
    }
    if (!res.data?.matches) {
      return this.offsideCachedEvents;
    }

    if (res.etag) {
      this.offsideEtag = res.etag;
    }

    const mapped = res.data.matches.map((m): SportEvent => {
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

      return {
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
      };
    });

    this.offsideCachedEvents = mapped;
    return mapped;
  }

  private async fetchStreamFree(): Promise<SportEvent[]> {
    const res = await fetchJsonWithTimeout<StreamFreeResponse>(
      `${env.STREAMFREE_BASE_URL}/streams`
    );
    if (!res.data?.streams) return [];

    return res.data.streams.map((s): SportEvent => {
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

      const startsAt = s.match_timestamp
        ? new Date(s.match_timestamp * 1000).toISOString()
        : new Date().toISOString();

      return {
        id: `streamfree-${s.stream_key}`,
        matchKey: buildMatchKey(s.name),
        title: s.name,
        sport: normalizeSportLabel(s.category),
        league: s.league || 'Live Stream',
        posterUrl: s.thumbnail_url,
        startsAt,
        isLive: true,
        viewers: s.viewers,
        sources,
      };
    });
  }

  private async fetchAuraSports(): Promise<SportEvent[]> {
    const res = await fetchJsonWithTimeout<AuraScheduleItem[] | { schedule?: AuraScheduleItem[]; matches?: AuraScheduleItem[] }>(
      `${env.AURASPORTS_BASE_URL}/schedule`
    );
    if (!res.data) return [];

    const list = Array.isArray(res.data)
      ? res.data
      : res.data.schedule || res.data.matches || [];

    return list
      .map((item, idx): SportEvent | null => {
        const title =
          item.title ||
          item.match ||
          (item.home && item.away ? `${item.home} vs ${item.away}` : null) ||
          (item.homeTeam && item.awayTeam ? `${item.homeTeam} vs ${item.awayTeam}` : null);

        if (!title) return null;

        const url = item.iframeUrl || extractIframeSrc(item.embedCode) || item.watchUrl;
        const sources: SportStreamSource[] = url
          ? [
              {
                id: `aura-${item.id ?? idx}-1`,
                provider: 'aurasports',
                name: 'AURA Sports · HD',
                quality: 'HD',
                embedUrl: url,
                isLive: Boolean(item.isLive || item.status?.toLowerCase() === 'live'),
              },
            ]
          : [];

        const isLive = Boolean(item.isLive || item.status?.toLowerCase() === 'live');

        return {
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
        };
      })
      .filter((e): e is SportEvent => e !== null);
  }

  private async fetchDaddyLive(): Promise<SportEvent[]> {
    if (!env.DADDYLIVE_API_KEY) return [];

    const url = `${env.DADDYLIVE_BASE_URL}/daddyapi.php?key=${encodeURIComponent(
      env.DADDYLIVE_API_KEY
    )}&endpoint=schedule`;

    const res = await fetchJsonWithTimeout<DaddyScheduleResponse>(url);
    if (!res.data?.success || !res.data.data) return [];

    const results: SportEvent[] = [];
    const now = Date.now();

    Object.entries(res.data.data).forEach(([, categoriesObj]) => {
      if (!categoriesObj || typeof categoriesObj !== 'object') return;

      Object.entries(categoriesObj).forEach(([categoryKey, eventsArr]) => {
        if (!Array.isArray(eventsArr)) return;

        eventsArr.forEach((ev, idx) => {
          const allChannels = [...(ev.channels || []), ...(ev.channels2 || [])];
          const sources: SportStreamSource[] = allChannels.map((ch) => ({
            id: `daddy-${ch.channel_id}`,
            provider: 'daddylive',
            name: `DaddyLive · ${ch.channel_name}`,
            quality: 'HD',
            embedUrl: `${env.DADDYLIVE_BASE_URL}/stream/stream-${ch.channel_id}.php`,
            isLive: true,
          }));

          const startsAt = new Date().toISOString();
          const isLive = sources.length > 0 && now > 0;

          results.push({
            id: `daddy-${buildMatchKey(ev.event)}-${idx}`,
            matchKey: buildMatchKey(ev.event),
            title: ev.event,
            sport: normalizeSportLabel(categoryKey),
            league: categoryKey,
            startsAt,
            isLive,
            sources,
          });
        });
      });
    });

    return results;
  }

  private deduplicateEvents(events: SportEvent[]): SportEvent[] {
    const map = new Map<string, SportEvent>();

    for (const ev of events) {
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
        if (!existing.viewers && ev.viewers) existing.viewers = ev.viewers;
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });
  }
}

export const sportsAggregator = new SportsAggregatorService();