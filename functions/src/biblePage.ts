export async function fetchBiblePage(path: string) {
  const response = await fetch('https://www.bible.com/pt/' + path, {
    signal: AbortSignal.timeout(8000), redirect: 'error'
  });
  if (!response.ok) throw new Error('Bible.com HTTP ' + response.status);
  return response.text();
}

// Os fragmentos são dados JSON. Nenhum script da página é executado.
export function bibleRows(html: string): string[] {
  const chunks: string[] = [];
  for (const match of html.matchAll(/self\.__next_f\.push\((.*?)\)<\/script>/g)) {
    const chunk: unknown = JSON.parse(match[1]);
    if (Array.isArray(chunk) && chunk[0] === 1 && typeof chunk[1] === 'string') chunks.push(chunk[1]);
  }
  return chunks.join('').split('\n');
}
