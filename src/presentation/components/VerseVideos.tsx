import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { getVerseVideos, VerseVideo } from '../../services/verseVideos';
import './VerseVideos.css';

function VideoLink({ video, onError }: { video: VerseVideo; onError: () => void }) {
  const minutes = Math.floor(video.duration / 60);
  const seconds = String(video.duration % 60).padStart(2, '0');
  return (
    <a className="verse-video-link" href={video.url} target="_blank" rel="noopener noreferrer">
      <span className="verse-video-cover">
        <img key={video.thumbnail} src={video.thumbnail} alt="" width={512} height={288}
          loading="lazy" referrerPolicy="no-referrer" onError={onError} />
        <span className="verse-video-play"><Play size={18} fill="currentColor" aria-hidden="true" /></span>
        {video.duration > 0 && <span className="verse-video-time">{minutes}:{seconds}</span>}
      </span>
      <span className="sr-only">Assistir no Bible.com em nova aba, </span>
      <strong>{video.title}</strong>
      {video.publisher && <span className="verse-video-publisher">{video.publisher}</span>}
    </a>
  );
}

export function VerseVideos({ reference }: { reference: string }) {
  const [videos, setVideos] = useState<VerseVideo[]>([]);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    let active = true;
    getVerseVideos(reference).then(items => { if (active) setVideos(items); });
    return () => { active = false; };
  }, [reference]);

  const video = videos[index];
  if (!video) return null;
  const move = (step: number) => setIndex(current => (current + step + videos.length) % videos.length);
  const skipBrokenImage = () => {
    setVideos(items => items.filter(item => item.url !== video.url));
    setIndex(0);
  };

  return (
    <div className="verse-videos" role="group" aria-label={'Vídeos para ' + reference}>
      <div aria-live="polite" aria-atomic="true">
        <VideoLink video={video} onError={skipBrokenImage} />
      </div>
      {videos.length > 1 && (
        <div className="verse-video-controls">
          <button type="button" aria-label="Vídeo anterior" onClick={() => move(-1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span>{index + 1} de {videos.length}</span>
          <button type="button" aria-label="Próximo vídeo" onClick={() => move(1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
