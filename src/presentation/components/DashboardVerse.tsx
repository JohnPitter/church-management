import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CalendarDays } from 'lucide-react';
import { ChapterLink, localChapterUrl } from './ChapterLink';
import { VerseVideos } from './VerseVideos';
import type { DailyVerse } from '../../data/daily-verses';

interface DashboardVerseProps {
  title: string;
  message: string;
  readVerse: () => DailyVerse;
  fallback: DailyVerse;
}

function useDailyReading(readVerse: () => DailyVerse, fallback: DailyVerse) {
  const load = useCallback(() => {
    const date = new Date().toLocaleDateString('pt-BR');
    try {
      return { date, verse: readVerse() };
    } catch (error) {
      console.error('Erro ao carregar versículo do painel', error);
      return { date, verse: fallback };
    }
  }, [readVerse, fallback]);
  const [reading, setReading] = useState(load);
  useEffect(() => {
    const refresh = () => {
      if (new Date().toLocaleDateString('pt-BR') !== reading.date) setReading(load());
    };
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [reading.date, load]);
  return reading;
}

export function DashboardVerse({ title, message, readVerse, fallback }: DashboardVerseProps) {
  const { date, verse } = useDailyReading(readVerse, fallback);
  return (
    <section className="dashboard-verse" aria-label={title}>
      <div className="dashboard-verse-copy">
        <div className="dashboard-verse-heading">
          <h2><BookOpen size={19} aria-hidden="true" />{title}</h2>
          <span><CalendarDays size={15} aria-hidden="true" />{date}</span>
        </div>
        <blockquote>"{verse.text}"</blockquote>
        <cite>{verse.reference} ({verse.version})</cite>
        <div className="dashboard-verse-footer">
          <p>{message}</p>
          <ChapterLink reference={verse.reference} version={verse.version} url={localChapterUrl(verse)} />
        </div>
      </div>
      <VerseVideos key={verse.reference} reference={verse.reference} />
    </section>
  );
}
