import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';

export interface VerseVideo {
  title: string;
  publisher: string;
  duration: number;
  url: string;
  thumbnail: string;
}

const cache = new Map<string, Promise<VerseVideo[]>>();

export function getVerseVideos(reference: string) {
  const pending = cache.get(reference);
  if (pending) return pending;
  const fetchVideos = httpsCallable<{ reference: string }, VerseVideo[]>(functions, 'getVerseVideos', { timeout: 12000 });
  const videos = fetchVideos({ reference })
    .then(response => response.data)
    .catch(error => {
      cache.delete(reference);
      console.warn('Vídeos do versículo indisponíveis', error);
      return [];
    });
  if (cache.size >= 6) cache.clear();
  cache.set(reference, videos);
  return videos;
}
