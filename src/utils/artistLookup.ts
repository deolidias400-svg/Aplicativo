export interface ArtistLookupResult {
  artistImageUrl: string | null;
  albumName: string | null;
}

const cache = new Map<string, ArtistLookupResult>();

const GENERIC_ARTISTS = new Set([
  'intercontinental web radio',
  'intercontinental',
  'radio intercontinental',
  'ao vivo',
  'live',
  'unknown',
  'desconhecido',
  'hits internacionais',
]);

function normalizeArtistName(raw: string): string {
  // Strip featured artists ("feat.", "ft.", "&", ",") for primary singer portrait lookup
  return raw
    .split(/\s+(?:feat\.?|ft\.?|featuring|with|x)\s+|,|&|\//i)[0]
    .trim();
}

async function fetchAudioDbArtistImage(artist: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch(
      `https://www.theaudiodb.com/api/v1/json/2/search.php?s=${encodeURIComponent(artist)}`,
      { signal }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      artists?: Array<{ strArtistThumb?: string | null; strArtistCutout?: string | null }> | null;
    };
    const match = data.artists?.[0];
    const url = match?.strArtistCutout || match?.strArtistThumb || null;
    return url && url.startsWith('http') ? url : null;
  } catch {
    return null;
  }
}

async function fetchWikipediaArtistImage(artist: string, signal?: AbortSignal): Promise<string | null> {
  const endpoints = ['https://pt.wikipedia.org', 'https://en.wikipedia.org'];
  const musicPattern =
    /(cantor|cantora|músic[oa]|banda|dupla|grupo musical|singer|musician|band|rapper|songwriter|dj|composer|vocalist|record producer)/i;

  for (const base of endpoints) {
    try {
      const searchRes = await fetch(
        `${base}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          `${artist} singer OR musician OR banda`
        )}&gsrlimit=3&prop=pageimages|pageterms&piprop=thumbnail&pithumbsize=480&format=json&origin=*`,
        { signal }
      );
      if (!searchRes.ok) continue;
      const data = (await searchRes.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              title?: string;
              thumbnail?: { source?: string };
              terms?: { description?: string[] };
            }
          >;
        };
      };

      const pages = data.query?.pages ? Object.values(data.query.pages) : [];
      for (const page of pages) {
        const desc = page.terms?.description?.join(' ') || '';
        if (page.thumbnail?.source && (musicPattern.test(desc) || page.title?.toLowerCase() === artist.toLowerCase())) {
          return page.thumbnail.source;
        }
      }
    } catch {
      // try next Wikipedia edition
    }
  }
  return null;
}

async function fetchItunesTrackMetadata(
  artist: string,
  title: string,
  signal?: AbortSignal
): Promise<{ albumName: string | null }> {
  try {
    const query = `${artist} ${title}`.trim();
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=1`,
      { signal }
    );
    if (!res.ok) return { albumName: null };
    const data = (await res.json()) as {
      results?: Array<{ collectionName?: string }>;
    };
    const albumName = data.results?.[0]?.collectionName?.trim() || null;
    return { albumName };
  } catch {
    return { albumName: null };
  }
}

export async function lookupArtistAndAlbum(
  artist: string,
  title: string,
  signal?: AbortSignal
): Promise<ArtistLookupResult> {
  const cleanArtist = normalizeArtistName(artist);
  const cleanTitle = title.trim();

  if (!cleanArtist || GENERIC_ARTISTS.has(cleanArtist.toLowerCase())) {
    return { artistImageUrl: null, albumName: null };
  }

  const cacheKey = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const [audioDbImg, itunesMeta] = await Promise.all([
    fetchAudioDbArtistImage(cleanArtist, signal),
    fetchItunesTrackMetadata(cleanArtist, cleanTitle, signal),
  ]);

  let artistImageUrl = audioDbImg;
  if (!artistImageUrl && !signal?.aborted) {
    artistImageUrl = await fetchWikipediaArtistImage(cleanArtist, signal);
  }

  const result: ArtistLookupResult = {
    artistImageUrl,
    albumName: itunesMeta.albumName,
  };

  if (!signal?.aborted) {
    cache.set(cacheKey, result);
  }

  return result;
}
