import { DomUtils, parseDocument } from 'htmlparser2';
import { warn } from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { fetchBiblePage } from './biblePage';

interface Verse { number: string; text: string }

export function chapterRequest(url: unknown) {
  if (typeof url !== 'string' || url.length > 100) return null;
  const match = /^https:\/\/www\.bible\.com\/pt\/(bible\/[1-9]\d{0,4}\/([A-Z0-9]{3}\.[1-9]\d{0,2})\.[A-Z0-9-]{2,15})$/.exec(url);
  if (!match || Number(match[2].split('.')[1]) > 150) return null;
  return { path: match[1], code: match[2] };
}

export function parseChapter(html: string, code: string): Verse[] {
  const root = parseDocument(html);
  const chapter = DomUtils.findOne(node => node.attribs['data-usfm'] === code, root.children);
  if (!chapter) throw new Error('Capítulo não encontrado');
  const verses = new Map<string, string>();
  const fragments = DomUtils.findAll(node => node.attribs['data-usfm']?.startsWith(code + '.'), chapter.children);
  for (const fragment of fragments) {
    const number = fragment.attribs['data-usfm'].slice(code.length + 1);
    if (!/^\d+(?:-\d+)?$/.test(number)) throw new Error('Numeração de versículo inválida');
    const notes = DomUtils.findAll(node => /(?:^|_)(?:label|note|x|body)(?:\s|$)/.test(node.attribs.class || '')
      || ['script', 'style'].includes(node.name), fragment.children);
    notes.forEach(note => DomUtils.removeElement(note));
    const text = DomUtils.textContent(fragment).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const previous = verses.get(number);
    verses.set(number, previous ? previous + ' ' + text : text);
  }
  if (!verses.size) throw new Error('Capítulo sem texto');
  return Array.from(verses, ([number, text]) => ({ number, text }));
}

const cache = new Map<string, { expires: number; verses: Promise<Verse[]> }>();

export const getBibleChapter = onCall(
  { region: 'southamerica-east1', maxInstances: 3, concurrency: 16, timeoutSeconds: 15 },
  async ({ data }) => {
    const request = chapterRequest(data?.url);
    if (!request) throw new HttpsError('invalid-argument', 'Capítulo inválido.');
    const { path, code } = request;
    const cached = cache.get(path);
    if (cached && cached.expires > Date.now()) return cached.verses;
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    const verses = fetchBiblePage(path).then(html => parseChapter(html, code)).catch(error => {
      cache.delete(path);
      warn('Falha ao carregar capítulo do Bible.com', { code, reason: String(error) });
      throw new HttpsError('unavailable', 'Capítulo temporariamente indisponível.');
    });
    cache.set(path, { expires: Date.now() + 3600000, verses });
    return verses;
  }
);
