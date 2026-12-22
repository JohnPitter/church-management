const test = require('node:test');
const assert = require('node:assert/strict');
const { passageCode, parseVerseVideos } = require('../lib/verseVideos');

const clip = {
  video_title: 'Romanos',
  video_publisher_name: 'BibleProject',
  video_runtime: 586,
  video_href: '/videos/27677-visao-geral-romanos-5-16',
  video_preview_url: 'https://imageproxy.youversionapi.com/{width}x{height}/https://storage.googleapis.com/yv-content-assets/legacy/videos/thumbnails/27677/pt.jpg'
};

function page(videos) {
  const row = '74:' + JSON.stringify(['$', null, null, {
    params: { usfm: 'ROM.5.3' }, pageProps: { relatedVideoData: videos }
  }]) + '\n';
  return [row.slice(0, 92), row.slice(92)].map(chunk =>
    '<script>self.__next_f.push(' + JSON.stringify([1, chunk]) + ')</script>').join('');
}

test('converte passagens e intervalos e recusa referências inválidas', () => {
  assert.equal(passageCode('Romanos 5:3'), 'ROM.5.3');
  assert.equal(passageCode('1 Coríntios 4:2'), '1CO.4.2');
  assert.equal(passageCode('Provérbios 3:5-6'), 'PRO.3.5-6');
  for (const ref of [null, {}, 'Romanos 5:0', 'João 3:5-4', 'constructor 1:1', 'https://example.org', 'Romanos 5:3/..']) {
    assert.equal(passageCode(ref), null);
  }
});

test('combina os fragmentos e só retorna miniaturas e links válidos, sem duplicatas', () => {
  const html = page([clip, clip, null, { ...clip, video_href: '//example.org' },
    { ...clip, video_href: '/videos/1-erro', video_preview_url: 'https://example.org/a.jpg' }]);
  assert.deepEqual(parseVerseVideos(html, 'ROM.5.3'), [{
    title: 'Romanos', publisher: 'BibleProject', duration: 586,
    url: 'https://www.bible.com/pt/videos/27677-visao-geral-romanos-5-16',
    thumbnail: clip.video_preview_url.replace('{width}x{height}', '512x')
  }]);
});

test('não mistura passagens e distingue ausência de vídeo de uma resposta inesperada', () => {
  assert.deepEqual(parseVerseVideos(page([]), 'ROM.5.3'), []);
  assert.throws(() => parseVerseVideos(page([clip]), 'ROM.5.4'));
  assert.throws(() => parseVerseVideos('<html></html>', 'ROM.5.3'));
});
