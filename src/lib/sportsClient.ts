import {
  ReplaySegment,
  ReplaySport,
  SportEvent,
  SportReplayItem,
  SportStreamSource,
  SportsSnapshot,
} from '../types';

const FETCH_TIMEOUT_MS = 8_500;
const ESPN_CACHE_TTL_MS = 60_000;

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

interface StreamedMatch {
  id: string;
  title: string;
  category: string;
  date: number;
  poster?: string;
  popular?: boolean;
  teams?: {
    home?: { name?: string; badge?: string };
    away?: { name?: string; badge?: string };
  };
  sources?: { source: string; id: string }[];
}

interface StreamedStreamItem {
  id: string;
  streamNo: number;
  language?: string;
  hd?: boolean;
  embedUrl: string;
  source: string;
}

interface WatchFootyMatch {
  matchId?: string;
  id?: string;
  title?: string;
  sport?: string;
  league?: string;
  date?: string | number;
  timestamp?: number;
  status?: string;
  isLive?: boolean;
  poster?: string;
  teams?: {
    home?: { name?: string; logoUrl?: string; badge?: string };
    away?: { name?: string; logoUrl?: string; badge?: string };
  };
  streams?: { url?: string; embedUrl?: string; name?: string; quality?: string }[];
}

interface PpvStreamItem {
  id?: string | number;
  name?: string;
  tag?: string;
  poster?: string;
  uri_name?: string;
  iframe?: string;
  starts_at?: number;
  ends_at?: number;
  always_live?: number;
}

interface PpvCategoryGroup {
  category?: string;
  streams?: PpvStreamItem[];
}

interface EspnCompetitor {
  homeAway?: 'home' | 'away';
  score?: string;
  team?: {
    displayName?: string;
    shortDisplayName?: string;
    name?: string;
    logo?: string;
  };
}

interface EspnCompetition {
  competitors?: EspnCompetitor[];
  status?: {
    displayClock?: string;
    period?: number;
    type?: {
      state?: 'pre' | 'in' | 'post';
      shortDetail?: string;
      detail?: string;
      completed?: boolean;
    };
  };
}

interface EspnEvent {
  name?: string;
  shortName?: string;
  date?: string;
  competitions?: EspnCompetition[];
}

interface EspnScoreboardResponse {
  leagues?: Array<{ name?: string; abbreviation?: string }>;
  events?: EspnEvent[];
}

interface EnrichedEspnInfo {
  league: string;
  homeTeam: string;
  awayTeam: string;
  homeTokens: string[];
  awayTokens: string[];
  homeLogo?: string;
  awayLogo?: string;
  liveScore?: string;
  matchClock?: string;
  state: 'pre' | 'in' | 'post';
}

const ESPN_LEAGUES: Array<{ path: string; label: string }> = [
  { path: 'soccer/eng.1', label: 'Premier League' },
  { path: 'soccer/uefa.champions', label: 'UEFA Champions League' },
  { path: 'soccer/esp.1', label: 'La Liga' },
  { path: 'soccer/ita.1', label: 'Serie A' },
  { path: 'soccer/ger.1', label: 'Bundesliga' },
  { path: 'basketball/nba', label: 'NBA' },
  { path: 'football/nfl', label: 'NFL' },
  { path: 'mma/ufc', label: 'UFC' },
  { path: 'racing/f1', label: 'Formula 1' },
  { path: 'hockey/nhl', label: 'NHL' },
];

let espnCache: { expiresAt: number; items: EnrichedEspnInfo[] } = {
  expiresAt: 0,
  items: [],
};

function normalizeSportLabel(raw?: string): string {
  if (!raw) return 'Other';
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === 'soccer' ||
    cleaned === 'football' ||
    cleaned.includes('premier') ||
    cleaned.includes('uefa') ||
    cleaned.includes('liga') ||
    cleaned.includes('serie a') ||
    cleaned.includes('bundesliga')
  ) {
    return 'Football';
  }
  if (cleaned.includes('american football') || cleaned === 'nfl') {
    return 'American Football';
  }
  if (cleaned.includes('basket') || cleaned === 'nba' || cleaned === 'ncaa') {
    return 'Basketball';
  }
  if (cleaned.includes('wrestl') || cleaned === 'wwe' || cleaned === 'aew') {
    return 'Wrestling';
  }
  if (
    cleaned === 'combat' ||
    cleaned === 'mma' ||
    cleaned === 'ufc' ||
    cleaned === 'boxing' ||
    cleaned === 'fight' ||
    cleaned === 'fighting'
  ) {
    return 'MMA';
  }
  if (
    cleaned.includes('motor') ||
    cleaned === 'racing' ||
    cleaned === 'f1' ||
    cleaned.includes('formula') ||
    cleaned.includes('motogp')
  ) {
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
    .replace(/\b(vs\.?|v\.?|at|@|fc|cf|sc|ac|afc)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function tokenizeTeamName(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/\b(fc|cf|sc|ac|afc|united|city|club|de|la|el|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length >= 3);
}

function extractIframeSrc(embedCode?: string): string | null {
  if (!embedCode) return null;
  const match = embedCode.match(/src=["']([^"']+)["']/i);
  if (!match) return null;
  const url = match[1].trim();
  return url.startsWith('//') ? `https:${url}` : url;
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

async function fetchEspnEnrichments(): Promise<EnrichedEspnInfo[]> {
  const now = Date.now();
  if (espnCache.expiresAt > now && espnCache.items.length > 0) {
    return espnCache.items;
  }

  const settled = await Promise.allSettled(
    ESPN_LEAGUES.map(async (lg) => {
      const data = await fetchJson<EspnScoreboardResponse>(
        `https://site.api.espn.com/apis/site/v2/sports/${lg.path}/scoreboard`
      );
      if (!data?.events) return [];

      const leagueName = data.leagues?.[0]?.abbreviation || lg.label;
      const mapped: EnrichedEspnInfo[] = [];

      for (const ev of data.events) {
        const comp = ev.competitions?.[0];
        const competitors = comp?.competitors || [];
        const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
        const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];

        const homeName =
          home?.team?.displayName || home?.team?.shortDisplayName || home?.team?.name || '';
        const awayName =
          away?.team?.displayName || away?.team?.shortDisplayName || away?.team?.name || '';

        const state = comp?.status?.type?.state || 'pre';
        const hasScores =
          (state === 'in' || state === 'post') &&
          home?.score !== undefined &&
          away?.score !== undefined;

        const liveScore = hasScores ? `${home?.score} - ${away?.score}` : undefined;
        const matchClock =
          state === 'in'
            ? comp?.status?.type?.shortDetail || comp?.status?.displayClock || 'LIVE'
            : state === 'post'
              ? comp?.status?.type?.shortDetail || 'FT'
              : undefined;

        mapped.push({
          league: leagueName,
          homeTeam: homeName,
          awayTeam: awayName,
          homeTokens: tokenizeTeamName(homeName || ev.name || ''),
          awayTokens: tokenizeTeamName(awayName || ''),
          homeLogo: home?.team?.logo,
          awayLogo: away?.team?.logo,
          liveScore,
          matchClock,
          state,
        });
      }

      return mapped;
    })
  );

  const items = settled
    .filter((r): r is PromiseFulfilledResult<EnrichedEspnInfo[]> => r.status === 'fulfilled')
    .flatMap((r) => r.value);

  espnCache = {
    expiresAt: now + ESPN_CACHE_TTL_MS,
    items,
  };

  return items;
}

function enrichEventsWithEspn(
  events: SportEvent[],
  espnItems: EnrichedEspnInfo[]
): SportEvent[] {
  if (espnItems.length === 0) return events;

  return events.map((ev) => {
    const titleLower = ev.title.toLowerCase();

    const matched = espnItems.find((info) => {
      if (info.homeTokens.length === 0) return false;
      const homeHit = info.homeTokens.some((tok) => titleLower.includes(tok));
      if (!homeHit) return false;
      if (info.awayTokens.length === 0) return true;
      return info.awayTokens.some((tok) => titleLower.includes(tok));
    });

    if (!matched) return ev;

    return {
      ...ev,
      league: matched.league || ev.league,
      homeTeam: ev.homeTeam || matched.homeTeam || undefined,
      awayTeam: ev.awayTeam || matched.awayTeam || undefined,
      homeLogo: ev.homeLogo || matched.homeLogo,
      awayLogo: ev.awayLogo || matched.awayLogo,
      liveScore: matched.liveScore ?? ev.liveScore,
      matchClock: matched.matchClock ?? ev.matchClock,
      isLive: matched.state === 'in' ? true : ev.isLive,
    };
  });
}

export async function resolveEventStreamsOnDemand(
  event: SportEvent
): Promise<SportStreamSource[]> {
  if (event.sources.length > 0) return event.sources;

  const resolved: SportStreamSource[] = [];

  if (event.streamedRefs && event.streamedRefs.length > 0) {
    const results = await Promise.allSettled(
      event.streamedRefs.slice(0, 3).map((ref) =>
        fetchJson<StreamedStreamItem[]>(
          `https://streamed.pk/api/stream/${encodeURIComponent(ref.source)}/${encodeURIComponent(ref.id)}`
        )
      )
    );

    results.forEach((res, idx) => {
      if (res.status === 'fulfilled' && Array.isArray(res.value)) {
        res.value.slice(0, 2).forEach((st) => {
          if (st.embedUrl) {
            resolved.push({
              id: `${event.id}-streamed-${idx}-${st.streamNo}`,
              provider: 'streamed',
              name: `Streamed · ${st.source.toUpperCase()} #${st.streamNo}`,
              quality: st.hd ? 'HD' : 'SD',
              embedUrl: st.embedUrl,
              isLive: event.isLive,
            });
          }
        });
      }
    });
  }

  if (event.sportsrcMatchId?.startsWith('wf:')) {
    const wfId = event.sportsrcMatchId.slice(3);
    const detail = await fetchJson<{
      streams?: { url?: string; embedUrl?: string; name?: string; quality?: string }[];
    }>(`https://api.watchfooty.st/api/v1/match/${encodeURIComponent(wfId)}`);

    (detail?.streams || []).forEach((st, idx) => {
      const embedUrl = st.embedUrl || st.url;
      if (embedUrl) {
        resolved.push({
          id: `${event.id}-wf-${idx}`,
          provider: 'watchfooty',
          name: `WatchFooty · ${st.name || `Stream ${idx + 1}`}`,
          quality: st.quality || 'HD',
          embedUrl,
          isLive: event.isLive,
        });
      }
    });
  }

  return resolved;
}

async function fetchStreamedAllEvents(): Promise<SportEvent[]> {
  const [liveRes, todayRes, allRes] = await Promise.allSettled([
    fetchJson<StreamedMatch[]>('https://streamed.pk/api/matches/live'),
    fetchJson<StreamedMatch[]>('https://streamed.pk/api/matches/all-today'),
    fetchJson<StreamedMatch[]>('https://streamed.pk/api/matches/all'),
  ]);

  const liveIds = new Set<string>();
  const rawMap = new Map<string, StreamedMatch>();
  const now = Date.now();
  const maxFutureMs = now + 72 * 60 * 60 * 1000;

  if (liveRes.status === 'fulfilled' && Array.isArray(liveRes.value)) {
    liveRes.value.forEach((m) => {
      liveIds.add(m.id);
      rawMap.set(m.id, m);
    });
  }
  if (todayRes.status === 'fulfilled' && Array.isArray(todayRes.value)) {
    todayRes.value.forEach((m) => {
      if (!rawMap.has(m.id) && m.date >= now - 3 * 60 * 60 * 1000) {
        rawMap.set(m.id, m);
      }
    });
  }
  if (allRes.status === 'fulfilled' && Array.isArray(allRes.value)) {
    allRes.value.forEach((m) => {
      if (!rawMap.has(m.id) && m.date > now && m.date <= maxFutureMs) {
        rawMap.set(m.id, m);
      }
    });
  }

  const allMatches = Array.from(rawMap.values());

  const topLive = allMatches
    .filter((m) => liveIds.has(m.id) && Array.isArray(m.sources) && m.sources.length > 0)
    .slice(0, 16);

  const preloadedStreams = new Map<string, SportStreamSource[]>();
  await Promise.allSettled(
    topLive.map(async (m) => {
      const firstRef = m.sources?.[0];
      if (!firstRef) return;
      const streams = await fetchJson<StreamedStreamItem[]>(
        `https://streamed.pk/api/stream/${encodeURIComponent(firstRef.source)}/${encodeURIComponent(firstRef.id)}`
      );
      if (Array.isArray(streams)) {
        preloadedStreams.set(
          m.id,
          streams
            .filter((s) => Boolean(s.embedUrl))
            .slice(0, 3)
            .map((s) => ({
              id: `streamed-${m.id}-${s.streamNo}`,
              provider: 'streamed',
              name: `Streamed · ${s.source.toUpperCase()} #${s.streamNo}`,
              quality: s.hd ? 'HD' : 'SD',
              embedUrl: s.embedUrl,
              isLive: true,
            }))
        );
      }
    })
  );

  return allMatches.map((m): SportEvent => {
    const isLive =
      liveIds.has(m.id) || (m.date <= now && now - m.date < 3 * 60 * 60 * 1000);

    const homeBadge = m.teams?.home?.badge
      ? `https://streamed.pk/api/images/badge/${m.teams.home.badge}.webp`
      : undefined;
    const awayBadge = m.teams?.away?.badge
      ? `https://streamed.pk/api/images/badge/${m.teams.away.badge}.webp`
      : undefined;
    const posterUrl = m.poster
      ? m.poster.startsWith('http')
        ? m.poster
        : `https://streamed.pk${m.poster}`
      : undefined;

    return {
      id: `streamed-${m.id}`,
      matchKey: buildMatchKey(m.title),
      title: m.title,
      sport: normalizeSportLabel(m.category),
      league: m.category ? m.category.toUpperCase() : 'Streamed',
      homeTeam: m.teams?.home?.name,
      awayTeam: m.teams?.away?.name,
      homeLogo: homeBadge,
      awayLogo: awayBadge,
      posterUrl,
      startsAt: new Date(m.date).toISOString(),
      isLive,
      sources: preloadedStreams.get(m.id) || [],
      streamedRefs: m.sources || [],
    };
  });
}

async function fetchWatchFootyEvents(): Promise<SportEvent[]> {
  const data = await fetchJson<WatchFootyMatch[] | { matches?: WatchFootyMatch[] }>(
    'https://api.watchfooty.st/api/v1/matches/all'
  );
  const list = Array.isArray(data) ? data : data?.matches || [];
  if (!Array.isArray(list)) return [];

  const now = Date.now();
  return list
    .map((m, idx): SportEvent | null => {
      const rawId = m.matchId || m.id;
      const title =
        m.title ||
        (m.teams?.home?.name && m.teams?.away?.name
          ? `${m.teams.home.name} vs ${m.teams.away.name}`
          : null);
      if (!title) return null;

      const ts =
        typeof m.timestamp === 'number'
          ? m.timestamp * 1000
          : typeof m.date === 'number'
            ? m.date
            : m.date
              ? new Date(m.date).getTime()
              : now;

      const isLive =
        Boolean(m.isLive) ||
        m.status?.toLowerCase() === 'live' ||
        m.status?.toLowerCase() === 'inprogress' ||
        (ts <= now && now - ts < 3 * 60 * 60 * 1000);

      if (!isLive && ts < now - 3 * 60 * 60 * 1000) return null;

      const sources: SportStreamSource[] = (m.streams || [])
        .filter((s) => Boolean(s.embedUrl || s.url))
        .map((s, sIdx) => ({
          id: `wf-${rawId ?? idx}-${sIdx}`,
          provider: 'watchfooty',
          name: `WatchFooty · ${s.name || `Stream ${sIdx + 1}`}`,
          quality: s.quality || 'HD',
          embedUrl: (s.embedUrl || s.url) as string,
          isLive,
        }));

      return {
        id: `watchfooty-${rawId ?? idx}`,
        matchKey: buildMatchKey(title),
        title,
        sport: normalizeSportLabel(m.sport),
        league: m.league || 'WatchFooty',
        homeTeam: m.teams?.home?.name,
        awayTeam: m.teams?.away?.name,
        homeLogo: m.teams?.home?.logoUrl || m.teams?.home?.badge,
        awayLogo: m.teams?.away?.logoUrl || m.teams?.away?.badge,
        posterUrl: m.poster,
        startsAt: new Date(ts).toISOString(),
        isLive,
        sources,
        sportsrcMatchId: rawId ? `wf:${rawId}` : undefined,
      };
    })
    .filter((e): e is SportEvent => e !== null);
}

async function fetchPpvWtfEvents(): Promise<SportEvent[]> {
  const data = await fetchJson<{ streams?: PpvCategoryGroup[] }>(
    'https://ppv.wtf/api/streams'
  );
  if (!data?.streams || !Array.isArray(data.streams)) return [];

  const nowSec = Math.floor(Date.now() / 1000);
  const events: SportEvent[] = [];

  data.streams.forEach((group) => {
    const sportLabel = normalizeSportLabel(group.category);
    (group.streams || []).forEach((st, idx) => {
      if (!st.name) return;
      const embedUrl =
        st.iframe || (st.uri_name ? `https://ppv.wtf/embed/${st.uri_name}` : '');
      const isLive =
        st.always_live === 1 ||
        (typeof st.starts_at === 'number' &&
          st.starts_at <= nowSec &&
          (!st.ends_at || st.ends_at >= nowSec));

      events.push({
        id: `ppvwtf-${st.id ?? idx}`,
        matchKey: buildMatchKey(st.name),
        title: st.name,
        sport: sportLabel,
        league: st.tag || group.category || 'PPV Live',
        posterUrl: st.poster,
        startsAt: st.starts_at
          ? new Date(st.starts_at * 1000).toISOString()
          : new Date().toISOString(),
        isLive,
        sources: embedUrl
          ? [
              {
                id: `ppvwtf-src-${st.id ?? idx}`,
                provider: 'ppvwtf',
                name: 'PPV.wtf · HD',
                quality: 'HD',
                embedUrl,
                isLive,
              },
            ]
          : [],
      });
    });
  });

  return events;
}

export async function fetchPublicSportsDirect(): Promise<SportsSnapshot> {
  const [
    offsideRes,
    streamFreeRes,
    auraRes,
    streamedRes,
    ppvRes,
    watchFootyRes,
    espnRes,
  ] = await Promise.allSettled([
    fetchJson<{ matches?: OffsideMatch[] }>('https://offside.st/api/v1/public/matches'),
    fetchJson<{ streams?: StreamFreeItem[] }>('https://streamfree.top/api/v1/streams'),
    fetchJson<
      AuraScheduleItem[] | { schedule?: AuraScheduleItem[]; matches?: AuraScheduleItem[] }
    >('https://aurasports.xyz/api/schedule'),
    fetchStreamedAllEvents(),
    fetchPpvWtfEvents(),
    fetchWatchFootyEvents(),
    fetchEspnEnrichments(),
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

  if (streamedRes.status === 'fulfilled') combined.push(...streamedRes.value);
  if (ppvRes.status === 'fulfilled') combined.push(...ppvRes.value);
  if (watchFootyRes.status === 'fulfilled') combined.push(...watchFootyRes.value);

  // Deduplicate by matchKey and merge multi-provider sources
  const map = new Map<string, SportEvent>();
  for (const ev of combined) {
    const key = ev.matchKey || ev.id;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        ...ev,
        sources: [...ev.sources],
        streamedRefs: ev.streamedRefs ? [...ev.streamedRefs] : undefined,
      });
    } else {
      const seenUrls = new Set(existing.sources.map((s) => s.embedUrl));
      for (const src of ev.sources) {
        if (!seenUrls.has(src.embedUrl)) {
          existing.sources.push(src);
          seenUrls.add(src.embedUrl);
        }
      }
      if (ev.streamedRefs?.length) {
        existing.streamedRefs = [...(existing.streamedRefs || []), ...ev.streamedRefs];
      }
      if (!existing.sportsrcMatchId && ev.sportsrcMatchId) {
        existing.sportsrcMatchId = ev.sportsrcMatchId;
      }
      existing.isLive = existing.isLive || ev.isLive;
      if (!existing.posterUrl && ev.posterUrl) existing.posterUrl = ev.posterUrl;
      if (!existing.homeLogo && ev.homeLogo) existing.homeLogo = ev.homeLogo;
      if (!existing.awayLogo && ev.awayLogo) existing.awayLogo = ev.awayLogo;
    }
  }

  const espnItems = espnRes.status === 'fulfilled' ? espnRes.value : [];
  const enrichedEvents = enrichEventsWithEspn(Array.from(map.values()), espnItems);

  const events = enrichedEvents.sort((a, b) => {
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    if (!a.isLive && !b.isLive) {
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    }
    const aPlayable = a.sources.length + (a.streamedRefs?.length || 0);
    const bPlayable = b.sources.length + (b.streamedRefs?.length || 0);
    return bPlayable - aPlayable;
  });

  const liveEvents = events.filter((e) => e.isLive);
  const categorySet = new Set<string>([
    'Football',
    'Basketball',
    'MMA',
    'Wrestling',
    'American Football',
    'Cricket',
    'Motorsport',
    'Hockey',
  ]);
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

// ── Two-Step Full-Match Sports Replay Client ──

interface ReplaysIndexPayload {
  items?: SportReplayItem[];
}

interface ResolveSegmentsPayload {
  segments?: Array<{
    id: string;
    label: string;
    sources: Array<{
      id: string;
      name: string;
      provider: string;
      embedUrl: string;
      quality?: string;
    }>;
  }>;
  fallbackPageUrl?: string;
}

export async function fetchSportsReplays(
  sport = 'all',
  type: 'full-match' | 'highlights' = 'full-match'
): Promise<SportReplayItem[]> {
  const endpoint = `/api/replays/index?sport=${encodeURIComponent(sport)}&type=${encodeURIComponent(type)}`;
  const data = await fetchJson<ReplaysIndexPayload>(endpoint);
  const items = Array.isArray(data?.items) ? data.items : [];

  return items.map((item): SportReplayItem => {
    const normalizedSegments: ReplaySegment[] | undefined = item.segments?.map((seg) => ({
      id: seg.id,
      label: seg.label,
      sources: seg.sources.map((src) => ({
        id: src.id,
        provider: 'replay',
        name: src.name,
        quality: src.quality || 'HD',
        embedUrl: src.embedUrl,
        isLive: false,
      })),
    }));

    const flatSources = normalizedSegments?.flatMap((s) => s.sources) || [];

    return {
      ...item,
      sport: (item.sport || 'Other') as ReplaySport,
      segments: normalizedSegments,
      competition: item.league || item.sourceSite,
      embedUrl: flatSources[0]?.embedUrl || '',
      sources: flatSources,
      provider: item.sourceSite,
    };
  });
}

export async function resolveReplaySegmentsOnDemand(
  item: SportReplayItem
): Promise<{ segments: ReplaySegment[]; fallbackPageUrl: string }> {
  if (item.segments && item.segments.length > 0) {
    return {
      segments: item.segments,
      fallbackPageUrl: item.detailUrl,
    };
  }

  const endpoint = `/api/replays/resolve?url=${encodeURIComponent(item.detailUrl)}`;
  const data = await fetchJson<ResolveSegmentsPayload>(endpoint);

  const segments: ReplaySegment[] = (data?.segments || []).map((seg) => ({
    id: seg.id,
    label: seg.label,
    sources: (seg.sources || []).map((src) => ({
      id: src.id,
      provider: 'replay',
      name: src.name,
      quality: src.quality || 'HD',
      embedUrl: src.embedUrl,
      isLive: false,
    })),
  }));

  return {
    segments,
    fallbackPageUrl: data?.fallbackPageUrl || item.detailUrl,
  };
}