import { useEffect, useRef, useState } from 'react';
import { ChapterVerse, getBibleChapter } from '../../services/bibleChapter';
import { LoadingState } from './common/LoadingState';
import { Modal } from './common/Modal';
import './ChapterReader.css';

function overlaps(number: string, selected: string) {
  const [start, end] = number.split('-').map(Number);
  const [from, to] = selected.split('-').map(Number);
  return start <= (to ?? from) && (end ?? start) >= from;
}

interface ReaderProps {
  url: string;
  reference: string;
  version: string;
  onClose: () => void;
}

export function ChapterReader({ url, reference, version, onClose }: ReaderProps) {
  const [chapter, selected = ''] = reference.split(':');
  const [verses, setVerses] = useState<ChapterVerse[] | null>();
  const [attempt, setAttempt] = useState(0);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getBibleChapter(url).then(result => {
      if (active) setVerses(result);
    }).catch(error => {
      console.warn('Não foi possível carregar o capítulo', error);
      if (active) setVerses(null);
    });
    return () => { active = false; };
  }, [url, attempt]);

  useEffect(() => {
    const reader = body.current;
    if (!reader) return;
    reader.focus({ preventScroll: true });
    const verse = reader.querySelector<HTMLElement>('[aria-current]');
    if (verse) reader.scrollTop = verse.offsetTop - reader.clientHeight / 3;
  }, [verses]);

  return (
    <Modal title={chapter + ' · ' + version} size="lg" onClose={onClose}>
      <div ref={body} className="chapter-reader" role="region" aria-label={chapter} tabIndex={0}>
        {verses === undefined && <LoadingState label="Carregando capítulo…" />}
        {verses === null && <div role="alert">
          <p>Não foi possível carregar o capítulo agora.</p>
          <button type="button" className="screen-primary" onClick={() => {
            setVerses(undefined);
            setAttempt(value => value + 1);
          }}>Tentar novamente</button>
        </div>}
        {verses?.map(verse => (
          <p key={verse.number} aria-current={overlaps(verse.number, selected) || undefined}>
            <sup>{verse.number}</sup> {verse.text}
          </p>
        ))}
        {verses && <small>Fonte · YouVersion, Bible.com · {version}</small>}
      </div>
    </Modal>
  );
}
