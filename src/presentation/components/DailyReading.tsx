import React, { useState } from 'react';
import { ArrowUpRight, BookOpen, BookOpenText, HandHeart } from 'lucide-react';
import { BibleDay, useBibleDay } from '../hooks/useBibleDay';
import { ChapterLink } from './ChapterLink';
import { LoadingState } from './common/LoadingState';
import { Modal } from './common/Modal';
import { DailyReadingMedia } from './DailyReadingMedia';
import SocialShareButtons from './SocialShareButtons';
import './DailyReading.css';

const source = 'https://www.bible.com/pt/verse-of-the-day';

function Reflection({ reading }: { reading: BibleDay }) {
  const [section, setSection] = useState<'devotional' | 'prayer'>();
  const { devotional, prayer } = reading;
  const isPrayer = section === 'prayer';
  if (!devotional && !prayer.length) return null;
  return <div className="reading-reflection">
    {devotional && <button type="button" onClick={() => setSection('devotional')}>
      <BookOpenText size={18} aria-hidden="true" /> Devocional
    </button>}
    {prayer.length > 0 && <button type="button" onClick={() => setSection('prayer')}>
      <HandHeart size={18} aria-hidden="true" /> Oração
    </button>}
    {section && <Modal size="lg" onClose={() => setSection(undefined)} title={isPrayer ? 'Oração' : devotional?.title || 'Devocional'}>
      <article className="reading-article">
        <strong>{reading.reference} · {reading.version}</strong>
        {(isPrayer ? prayer : devotional?.paragraphs)?.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        <a href={source} target="_blank" rel="noopener noreferrer">YouVersion · Bible.com <ArrowUpRight size={16} aria-hidden="true" /></a>
      </article>
    </Modal>}
  </div>;
}

function ReadingCard({ reading }: { reading: BibleDay }) {
  return <section className="daily-reading" aria-label="Versículo do Dia">
    <div className="reading-copy">
      <div className="reading-heading">
        <h2><BookOpen size={20} aria-hidden="true" />Versículo do Dia</h2>
        <time dateTime={reading.date}>{reading.date.split('-').reverse().join('/')}</time>
      </div>
      <blockquote>{reading.text}</blockquote>
      <div className="reading-reference">
        <cite>{reading.reference} · {reading.version}</cite>
        <a href={source} target="_blank" rel="noopener noreferrer">YouVersion <ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
      <div className="reading-links">
        <ChapterLink reference={reading.reference} version={reading.version} url={reading.chapterUrl} className="screen-primary" />
        <SocialShareButtons title={reading.reference + ' · ' + reading.version} description={reading.text}
          url={reading.passageUrl} imageUrl={reading.images[0]?.full} />
      </div>
      <Reflection reading={reading} />
    </div>
    <DailyReadingMedia reading={reading} />
  </section>;
}

export function DailyReading({ children }: { children: React.ReactNode }) {
  const reading = useBibleDay();
  if (reading === undefined) return <LoadingState label="Carregando leitura do dia…" />;
  return reading ? <ReadingCard key={reading.date} reading={reading} /> : <>{children}</>;
}
