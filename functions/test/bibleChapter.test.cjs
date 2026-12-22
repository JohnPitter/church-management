const test = require('node:test');
const assert = require('node:assert/strict');
const { chapterRequest, parseChapter } = require('../lib/bibleChapter');

test('aceita apenas capítulos do Bible.com e rejeita caminhos externos', () => {
  const base = 'https://www.bible.com/pt/bible/211/';
  assert.deepEqual(chapterRequest(base + 'ROM.5.NTLH'), { path: 'bible/211/ROM.5.NTLH', code: 'ROM.5' });
  for (const url of [null, 'https://example.org', base + 'ROM.5.3.NTLH', base + 'PSA.151.NTLH', base + '../x']) {
    assert.equal(chapterRequest(url), null);
  }
});

test('une versos fragmentados, remove notas e recusa um capítulo diferente ou vazio', () => {
  const html = '<div data-usfm="ROM.5"><span data-usfm="ROM.5.1"><span class="a_label">1</span>Graça &amp; paz</span>' +
    '<span data-usfm="ROM.5.1">a todos.<span class="a_note">Nota</span></span><span data-usfm="ROM.5.2-3">Amém.</span></div>';
  assert.deepEqual(parseChapter(html, 'ROM.5'), [{ number: '1', text: 'Graça & paz a todos.' }, { number: '2-3', text: 'Amém.' }]);
  assert.throws(() => parseChapter(html, 'ROM.6'));
  assert.throws(() => parseChapter('<div data-usfm="ROM.5"></div>', 'ROM.5'));
});
