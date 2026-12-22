import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface ContentCoverProps {
  src?: string;
  title: string;
  featured?: boolean;
  icon?: LucideIcon;
}

export function ContentCover({ src, title, featured, icon: Icon = BookOpen }: ContentCoverProps) {
  const [failedSource, setFailedSource] = useState<string>();
  return <div className="post-cover">
    {src && src !== failedSource
      ? <img src={src} alt={title} loading={featured ? 'eager' : 'lazy'} onError={() => setFailedSource(src)} />
      : <div className="post-cover-placeholder" aria-hidden="true"><Icon size={46} strokeWidth={1.5} /></div>}
  </div>;
}

