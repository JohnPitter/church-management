import { fireEvent, render, screen } from '@testing-library/react';
import { getVerseVideos } from '../../../services/verseVideos';
import { VerseVideos } from '../VerseVideos';

jest.mock('../../../services/verseVideos', () => ({ getVerseVideos: jest.fn() }));

const videos = ['Esperança', 'Fé'].map((title, i) => ({
  title, publisher: 'BibleProject', duration: 586,
  thumbnail: 'https://example.test/' + i + '.jpg', url: 'https://www.bible.com/pt/videos/' + i
}));

it('alterna vídeos, identifica a duração e ignora miniaturas indisponíveis', async () => {
  jest.mocked(getVerseVideos).mockResolvedValueOnce(videos);
  render(<VerseVideos reference="João 3:16" />);
  const first = await screen.findByRole('link', { name: /Esperança/ });
  expect(first).toHaveAttribute('href', videos[0].url);
  expect(first).toHaveTextContent('9:46');
  fireEvent.click(screen.getByRole('button', { name: 'Vídeo anterior' }));
  expect(screen.getByRole('link')).toHaveAttribute('href', videos[1].url);
  fireEvent.error(screen.getByAltText(''));
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', videos[0].url);
  fireEvent.error(screen.getByAltText(''));
  expect(screen.queryByRole('group')).not.toBeInTheDocument();
});
