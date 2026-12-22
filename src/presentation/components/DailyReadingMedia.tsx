import React, { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Expand, ImageIcon, Play } from 'lucide-react';
import type { BibleDay } from '../hooks/useBibleDay';
import { Modal } from './common/Modal';
import SocialShareButtons from './SocialShareButtons';

function VideoPlayer({ video, reference }: { video: NonNullable<BibleDay['video']>; reference: string }) {
  const [failed, setFailed] = useState(false);
  const sources = [
    { src: video.webm, type: 'video/webm' },
    { src: video.hls, type: 'application/vnd.apple.mpegurl' }
  ].filter(source => source.src);
  return <>
    {!failed && sources.length > 0 && (
      <video className="reading-player" controls playsInline autoPlay poster={video.poster}
        aria-label={'Vídeo de ' + reference}
        onError={event => {
          if (event.target === event.currentTarget || event.target === event.currentTarget.lastElementChild) setFailed(true);
        }}>
        {sources.map(source => <source key={source.type} {...source} />)}
      </video>
    )}
    {(failed || !sources.length) && <p role="status">Vídeo indisponível neste navegador. Abra o vídeo no Bible.com.</p>}
    <div className="reading-links">
      <span>{video.publisher}</span>
      <a href={video.url} target="_blank" rel="noopener noreferrer">Assistir no Bible.com <ArrowUpRight size={16} aria-hidden="true" /></a>
    </div>
  </>;
}

function Gallery({ reading }: { reading: BibleDay }) {
  const [index, setIndex] = useState(0);
  const { images, reference } = reading;
  const image = images[index];
  const move = (step: number) => setIndex(current => (current + step + images.length) % images.length);
  return <>
    <img className="reading-full-image" src={image.full} alt={reference + ' — ' + reading.text} referrerPolicy="no-referrer" />
    {images.length > 1 && <div className="reading-pager">
      <button type="button" aria-label="Imagem anterior" onClick={() => move(-1)}><ChevronLeft /></button>
      <span aria-live="polite">{index + 1} de {images.length}</span>
      <button type="button" aria-label="Próxima imagem" onClick={() => move(1)}><ChevronRight /></button>
    </div>}
    <div className="reading-links">
      <a href={image.full} target="_blank" rel="noopener noreferrer">Abrir imagem <ArrowUpRight size={16} aria-hidden="true" /></a>
      <SocialShareButtons url={image.full} imageUrl={image.full} title={reference} description={image.credit} />
    </div>
    <small>{image.credit}</small>
  </>;
}

export function DailyReadingMedia({ reading }: { reading: BibleDay }) {
  const [open, setOpen] = useState<'video' | 'image'>();
  const [brokenPoster, setBrokenPoster] = useState(false);
  const [brokenImage, setBrokenImage] = useState(false);
  const { video, images, reference } = reading;
  const image = images[0];
  if (!image && !video) return null;
  return <div className="reading-media">
    {image && <button type="button" className="reading-cover" aria-label={'Ver imagens de ' + reference} onClick={() => setOpen('image')}>
      {brokenImage ? <ImageIcon aria-hidden="true" /> :
        <img src={image.preview} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBrokenImage(true)} />}
      <span><Expand size={15} aria-hidden="true" /> {images.length === 1 ? 'Imagem' : images.length + ' imagens'}</span>
    </button>}
    {video && <button type="button" className="reading-film" aria-label={'Reproduzir vídeo de ' + reference} onClick={() => setOpen('video')}>
      {!brokenPoster && video.poster && <img src={video.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBrokenPoster(true)} />}
      <span><Play size={16} fill="currentColor" aria-hidden="true" /> Vídeo</span>
    </button>}
    {open && <Modal size={open === 'video' ? 'md' : 'lg'} onClose={() => setOpen(undefined)}
      title={(open === 'video' ? 'Vídeo' : 'Imagens') + ' · ' + reference}>
      {open === 'video' && video ? <VideoPlayer video={video} reference={reference} /> : <Gallery reading={reading} />}
    </Modal>}
  </div>;
}
