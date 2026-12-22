import { useRef, useState } from 'react';
import { ChapterReader } from './ChapterReader';
import { BookOpen } from 'lucide-react';
import books from '../../../functions/src/bibleBooks.json';
import type { DailyVerse } from '../../data/daily-verses';

export function localChapterUrl({ reference, version }: Pick<DailyVerse, 'reference' | 'version'>) {
  const parts = /^(.+) (\d+):\d+(?:-\d+)?$/.exec(reference.trim());
  if (!parts || !Object.prototype.hasOwnProperty.call(books, parts[1])) return null;
  const book = books[parts[1] as keyof typeof books];
  const [edition, abbreviation] = version === 'NVI' ? ['129', 'NVI'] : ['211', 'NTLH'];
  return `https://www.bible.com/pt/bible/${edition}/${book}.${parts[2]}.${abbreviation}`;
}

interface ChapterLinkProps {
  url: string | null;
  reference: string;
  version: string;
  className?: string;
}

export function ChapterLink({ url, reference, version, className }: ChapterLinkProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  if (!url) return null;
  return <>
    <button ref={button} type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      Ler contexto completo <BookOpen size={17} aria-hidden="true" />
    </button>
    {open && <ChapterReader key={url} url={url} reference={reference} version={version} onClose={() => {
      setOpen(false);
      button.current?.focus({ preventScroll: true });
    }} />}
  </>;
}
