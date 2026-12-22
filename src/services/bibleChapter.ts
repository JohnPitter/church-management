import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';

export interface ChapterVerse { number: string; text: string }

export async function getBibleChapter(url: string) {
  const read = httpsCallable<{ url: string }, ChapterVerse[]>(functions, 'getBibleChapter', { timeout: 12000 });
  const response = await read({ url });
  return response.data;
}
