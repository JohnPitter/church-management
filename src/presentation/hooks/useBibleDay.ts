import { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';

export interface BibleDay {
  date: string;
  reference: string;
  text: string;
  version: string;
  chapter: string;
  chapterUrl: string;
  passageUrl: string;
  images: { preview: string; full: string; credit: string }[];
  video: { poster: string; url: string; publisher: string; webm: string; hls: string } | null;
  prayer: string[];
  devotional: { title: string; paragraphs: string[] } | null;
}

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
let cache: { day: string; expires: number; value: Promise<BibleDay> } | undefined;

function fetchReading(day: string) {
  if (cache && cache.day === day && cache.expires > Date.now()) return cache.value;
  const read = httpsCallable<void, BibleDay>(functions, 'getDailyReading', { timeout: 12000 });
  const value = read().then(response => response.data);
  cache = { day, expires: Date.now() + 15 * 60 * 1000, value };
  return value;
}

export function useBibleDay() {
  const [reading, setReading] = useState<BibleDay | null>();
  useEffect(() => {
    let active = true;
    let lastDay = '';
    let nextCheck = 0;
    const refresh = async () => {
      const day = today();
      if (lastDay === day && Date.now() < nextCheck) return;
      if (lastDay !== day) setReading(undefined);
      lastDay = day;
      nextCheck = Date.now() + 15 * 60 * 1000;
      try {
        const result = await fetchReading(day);
        if (active && lastDay === day) setReading(result);
      } catch (error) {
        if (!active || lastDay !== day) return;
        console.warn('Leitura do Bible.com indisponível', error);
        cache = undefined;
        nextCheck = Date.now() + 60000;
        setReading(current => current ?? null);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return reading;
}
