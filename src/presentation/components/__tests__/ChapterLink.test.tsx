import { DAILY_VERSES } from '../../../data/daily-verses';
import { localChapterUrl } from '../ChapterLink';

it('abre o capítulo inteiro sem incluir o versículo ou o intervalo', () => {
  expect(localChapterUrl({ reference: 'Romanos 5:3', version: 'NTLH' })).toBe('https://www.bible.com/pt/bible/211/ROM.5.NTLH');
  expect(localChapterUrl({ reference: '1 Coríntios 4:2-5', version: 'NTLH' })).toBe('https://www.bible.com/pt/bible/211/1CO.4.NTLH');
  expect(localChapterUrl({ reference: 'João 3:16', version: 'NVI' })).toBe('https://www.bible.com/pt/bible/129/JHN.3.NVI');
});

it('resolve todas as referências locais dos dois painéis', () => {
  expect(DAILY_VERSES.filter(verse => !localChapterUrl(verse))).toEqual([]);
});
