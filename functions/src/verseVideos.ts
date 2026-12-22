import bookCodes from './bibleBooks.json';
import { bibleRows, fetchBiblePage } from './biblePage';
import { warn } from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

const books: Record<string, string> = bookCodes;

export function passageCode(reference: unknown): string | null {
  if (typeof reference !== 'string' || reference.length > 50) return null;
  const match = /^(.+) ([1-9]\d{0,2}):([1-9]\d{0,2})(?:-([1-9]\d{0,2}))?$/.exec(reference.trim());
  if (!match || !Object.prototype.hasOwnProperty.call(books, match[1])) return null;
  const [, book, chapter, start, end] = match;
  if (+chapter > 150 || +start > 176 || (end && (+end <= +start || +end > 176))) return null;
  return books[book] + '.' + chapter + '.' + start + (end ? '-' + end : '');
}

interface VerseVideo {
  title: string;
  publisher: string;
  duration: number;
  url: string;
  thumbnail: string;
}

function videoFromSource(raw: unknown): VerseVideo | null {
  if (!raw || typeof raw !== 'object') return null;
  const { video_href: path, video_title: title, video_runtime: seconds,
    video_publisher_name: publisher, video_preview_url: preview } = raw as Record<string, unknown>;
  if (typeof title !== 'string' || !title.trim() || typeof path !== 'string' ||
      !/^\/videos\/\d+-[a-z0-9-]+$/i.test(path) || typeof preview !== 'string') return null;
  const thumbnail = preview.replace('{width}x{height}', '512x');
  if (!/^https:\/\/imageproxy\.youversionapi\.com\/\d+x\/https:\/\/storage\.googleapis\.com\/yv-content-assets\/[\w/-]+\.(?:jpg|jpeg|png|webp)$/i.test(thumbnail)) return null;
  return {
    title: title.slice(0, 160),
    publisher: typeof publisher === 'string' ? publisher.slice(0, 80) : '',
    duration: typeof seconds === 'number' && Number.isInteger(seconds) && seconds > 0 ? seconds : 0,
    url: 'https://www.bible.com/pt' + path,
    thumbnail
  };
}

export function parseVerseVideos(html: string, code: string): VerseVideo[] {
  for (const row of bibleRows(html)) {
    if (!row.includes('"relatedVideoData"')) continue;
    const data = JSON.parse(row.slice(row.indexOf(':') + 1))?.[3];
    const videos: unknown = data?.pageProps?.relatedVideoData;
    if (data?.params?.usfm !== code || !Array.isArray(videos)) continue;
    const unique = new Map<string, VerseVideo>();
    for (const raw of videos) {
      const video = videoFromSource(raw);
      if (video) unique.set(video.url, video);
    }
    return [...unique.values()];
  }
  throw new Error('Metadados da passagem indisponíveis');
}

async function fetchVideos(code: string) {
  const html = await fetchBiblePage('bible/211/' + code + '.NTLH');
  return parseVerseVideos(html, code);
}

const cache = new Map<string, { expires: number; videos: Promise<VerseVideo[]> }>();

export const getVerseVideos = onCall(
  { region: 'southamerica-east1', maxInstances: 3, concurrency: 16, timeoutSeconds: 15 },
  async ({ data }) => {
    const code = passageCode(data?.reference);
    if (!code) throw new HttpsError('invalid-argument', 'Referência bíblica inválida.');
    const cached = cache.get(code);
    if (cached && cached.expires > Date.now()) return cached.videos;
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    const videos = fetchVideos(code).catch(error => {
      warn('Falha ao buscar vídeos do versículo', { code, reason: String(error) });
      cache.delete(code);
      return [];
    });
    cache.set(code, { expires: Date.now() + 6 * 60 * 60 * 1000, videos });
    return videos;
  }
);
