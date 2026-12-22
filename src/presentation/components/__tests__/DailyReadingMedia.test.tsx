import { fireEvent, render, screen } from '@testing-library/react';
import type { BibleDay } from '../../hooks/useBibleDay';
import { DailyReadingMedia } from '../DailyReadingMedia';

const reading: BibleDay = {
  date: '2026-12-15', reference: 'João 3:16', chapter: 'João 3', version: 'NTLH', text: 'Texto de teste',
  passageUrl: '', chapterUrl: '', devotional: null, prayer: [], images: [],
  video: { publisher: 'Autor', url: 'https://www.bible.com/pt/videos/1', poster: '', webm: 'high.webm', hls: 'playlist.m3u8' }
};

it('aguarda o toque para carregar e tenta o outro formato quando o primeiro falha', () => {
  render(<DailyReadingMedia reading={reading} />);
  expect(document.querySelector('video')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Reproduzir vídeo/ }));
  const video = screen.getByLabelText('Vídeo de João 3:16');
  const sources = video.querySelectorAll('source');
  expect(sources).toHaveLength(2);
  fireEvent.error(sources[0]);
  expect(video).toBeInTheDocument();
  fireEvent.error(sources[1]);
  expect(video).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Assistir no Bible.com/ })).toHaveAttribute('href', reading.video?.url);
});

it('omite todas as mídias quando a leitura tem apenas texto', () => {
  const { container } = render(<DailyReadingMedia reading={{ ...reading, video: null }} />);
  expect(container).toBeEmptyDOMElement();
});
