import { DomUtils, parseDocument } from 'htmlparser2';
import { warn } from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { bibleRows, fetchBiblePage } from './biblePage';

type Fields = Record<string, unknown>;
const record = (value: unknown): Fields => value && typeof value === 'object' ? value as Fields : {};
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const origin = 'https://www.bible.com/pt';

function* elements(node: unknown): Generator<Fields> {
  if (!Array.isArray(node)) return;
  if (node[0] === '$') {
    const props = record(node[3]);
    yield props;
    yield* elements(props.children);
  } else {
    for (const child of node) yield* elements(child);
  }
}

function readProps(html: string) {
  let day: Fields = {};
  let player: Fields = {};
  for (const row of bibleRows(html)) {
    if (!row.includes('"defaultVersion":') && !row.includes('"videoPageHref":')) continue;
    const json = row.match(/[0-9a-f]+:(\[.*)$/)?.[1];
    if (!json) continue;
    for (const props of elements(JSON.parse(json))) {
      if (props.defaultVersion && props.date) day = props;
      if (props.videoPageHref && props.videoId) player = props;
    }
  }
  return { day, player };
}

function imageUrl(value: unknown) {
  const url = text(value).replace(/^\/\//, 'https://');
  return /^https:\/\/imageproxy\.youversionapi\.com\/\d+x\d*\/https:\/\/(?:s3\.amazonaws\.com\/static-youversionapi-com|storage\.googleapis\.com\/yv-content-assets)\/[\w/-]+\.(?:jpe?g|png|webp)$/i.test(url) ? url : '';
}

function imagesOf(version: Fields) {
  const images = array(version.images).map(image => {
    const sizes = array(record(image).renditions).map(record).sort((a, b) => Number(b.width) - Number(a.width));
    const full = sizes.map(size => imageUrl(size.url)).find(Boolean);
    if (!full) return null;
    const preview = imageUrl(sizes.find(size => size.width === 640)?.url) || full;
    return { full, preview, credit: text(record(image).attribution) };
  });
  return images.filter((image): image is NonNullable<typeof image> => Boolean(image)).slice(0, 12);
}

function videoOf(player: Fields) {
  const path = text(player.videoPageHref);
  if (!/^\/videos\/\d+(?:-[a-z0-9-]+)?$/i.test(path)) return null;
  const publisher = [...elements(player.caption)].find(p => text(p.href).startsWith('/organizations/'));
  const source = (url: unknown) => /^https:\/\/yv-content-assets\.youversionapi\.com\/delivery\/videos\/[\da-f-]+\/[\w-]+\.(?:webm|m3u8)$/i.test(text(url)) ? text(url) : '';
  return {
    url: origin + path, publisher: text(publisher?.children), poster: imageUrl(player.posterUrl),
    webm: source(player.webmUrl), hls: source(player.hlsUrl)
  };
}

function reflections(html: string) {
  const root = parseDocument(html);
  const article = DomUtils.getElementsByTagName('article', root)[0];
  const prayer = DomUtils.getElementsByTagName('section', root).find(section => {
    const title = DomUtils.getElementsByTagName('h2', section.children, false)[0];
    return title && DomUtils.textContent(title).trim().toUpperCase() === 'ORAÇÃO';
  });
  const paragraphs = (element: typeof article) => element
    ? DomUtils.getElementsByTagName('p', element).map(p => DomUtils.textContent(p).trim()).filter(Boolean)
    : [];
  const heading = article && DomUtils.getElementsByTagName('h2', article)[0];
  const content = paragraphs(article).filter(p => p.toUpperCase() !== 'DEVOCIONAL');
  return {
    devotional: content.length ? { title: heading ? DomUtils.textContent(heading) : 'Devocional', paragraphs: content } : null,
    prayer: prayer ? paragraphs(prayer) : []
  };
}

export function parseDailyReading(html: string) {
  const { day, player } = readProps(html);
  const version = record(day.defaultVersion);
  const title = record(version.referenceTitle);
  const edition = record(version.versionData);
  const date = text(day.date);
  const reference = text(title.title);
  const passage = text(title.usfm);
  const abbreviation = text(edition.local_abbreviation) || text(edition.abbreviation);
  const content = array(version.verses).map(verse => text(record(verse).content)).filter(Boolean).join(' ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !reference || !content || !/^[0-9A-Z]{3}\.\d+\.\d+(?:-\d+)?(?:\+(?:[0-9A-Z]{3}\.\d+\.)?\d+(?:-\d+)?)*$/.test(passage)
      || !Number.isInteger(edition.id) || !/^[A-Z0-9-]+$/i.test(abbreviation)) {
    throw new Error('Leitura diária inválida');
  }
  const chapter = passage.split('.').slice(0, 2).join('.');
  const link = (code: string) => origin + '/bible/' + edition.id + '/' + code + '.' + abbreviation;
  return {
    date, reference, text: content, version: abbreviation, chapter: text(title.bookAndChapter),
    chapterUrl: link(chapter), passageUrl: link(passage), images: imagesOf(version), video: videoOf(player),
    ...reflections(html)
  };
}

let cache: { day: string; expires: number; reading: Promise<ReturnType<typeof parseDailyReading>> } | undefined;

export const getDailyReading = onCall(
  { region: 'southamerica-east1', maxInstances: 3, concurrency: 16, timeoutSeconds: 15 },
  async () => {
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    if (cache && cache.day === day && cache.expires > Date.now()) return cache.reading;
    const reading = fetchBiblePage('verse-of-the-day').then(parseDailyReading).catch(error => {
      warn('Falha ao obter a leitura diária do Bible.com', { reason: String(error) });
      cache = undefined;
      throw new HttpsError('unavailable', 'Leitura diária temporariamente indisponível.');
    });
    cache = { day, expires: Date.now() + 15 * 60 * 1000, reading };
    return reading;
  }
);
