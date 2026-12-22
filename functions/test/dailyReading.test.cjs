const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDailyReading } = require('../lib/dailyReading');

const art = '//imageproxy.youversionapi.com/640x640/https://s3.amazonaws.com/static-youversionapi-com/images/base/1/a.jpg';

function page(player = {}, images = []) {
  const version = {
    versionData: { id: 211, local_abbreviation: 'NTLH' },
    referenceTitle: { bookAndChapter: 'João 3', title: 'João 3:16-17', usfm: 'JHN.3.16-17' },
    verses: [{ content: 'Primeira parte.' }, { content: 'Segunda parte.' }], images
  };
  const rows = [
    ['$', 'p', null, { date: '2026-12-15', defaultVersion: version }],
    ['$', 'figure', null, { children: ['$', 'video', null, player] }]
  ].map((node, index) => index + ':' + JSON.stringify(node)).join('\n');
  return [rows.slice(0, 60), rows.slice(60)].map(chunk =>
    '<script>self.__next_f.push(' + JSON.stringify([1, chunk]) + ')</script>').join('');
}

test('lê a referência completa e o capítulo mesmo sem vídeo, imagem ou reflexão', () => {
  const result = parseDailyReading(page());
  assert.equal(result.text, 'Primeira parte. Segunda parte.');
  assert.equal(result.passageUrl, 'https://www.bible.com/pt/bible/211/JHN.3.16-17.NTLH');
  assert.equal(result.chapterUrl, 'https://www.bible.com/pt/bible/211/JHN.3.NTLH');
  assert.deepEqual(result.images, []);
  assert.deepEqual(result.prayer, []);
  assert.equal(result.devotional, null);
  assert.equal(result.video, null);
});

test('extrai mídia e reflexões como texto, sem repassar marcação do fornecedor', () => {
  const webmUrl = 'https://yv-content-assets.youversionapi.com/delivery/videos/12-ab/high.webm';
  const html = page({ videoId: 42, videoPageHref: '/videos/42-dia', webmUrl },
    [{ renditions: [{ width: 640, url: art }] }]);
  const result = parseDailyReading(html + '<article><p>DEVOCIONAL</p><h2>Leitura</h2><p>Fé &amp; <i>vida</i></p></article>' +
    '<section><h2>Oração</h2><p>Amém.</p></section>');
  assert.equal(result.images[0].full, 'https:' + art);
  assert.equal(result.video.webm, webmUrl);
  assert.equal(result.video.url, 'https://www.bible.com/pt/videos/42-dia');
  assert.deepEqual(result.prayer, ['Amém.']);
  assert.deepEqual(result.devotional, { title: 'Leitura', paragraphs: ['Fé & vida'] });
});

test('descarta mídia fora dos hosts esperados e recusa página sem leitura', () => {
  const result = parseDailyReading(page({ videoId: 1, videoPageHref: '//example.org' },
    [{ renditions: [{ width: 640, url: 'https://example.org/a.jpg' }] }]));
  assert.equal(result.video, null);
  assert.equal(result.images.length, 0);
  assert.throws(() => parseDailyReading('<html></html>'), /inválida/);
});
