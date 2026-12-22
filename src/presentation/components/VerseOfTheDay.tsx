import { DailyReading } from './DailyReading';
import React from 'react';
import { simpleVerseService } from '../../services/SimpleVerseService';
import { DashboardVerse } from './DashboardVerse';

const readVerse = () => simpleVerseService.getTodaysVerse();
const fallback = {
  text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.',
  reference: 'João 3:16',
  version: 'NVI'
};

export function VerseOfTheDay() {
  return (
    <DailyReading>
      <DashboardVerse
        title="Versículo do Dia"
        message="Que Deus abençoe seu dia e sua caminhada de fé."
        readVerse={readVerse}
        fallback={fallback}
      />
    </DailyReading>
  );
}

export default VerseOfTheDay;
