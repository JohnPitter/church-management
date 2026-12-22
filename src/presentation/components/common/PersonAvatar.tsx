import React, { useState } from 'react';
import { UserRound } from 'lucide-react';

interface PersonAvatarProps {
  name: string;
  src?: string;
}

export function PersonAvatar({ name, src }: PersonAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0]?.[0];

  return <span className="person-avatar">
    {src && src !== failedSrc
      ? <img src={src} alt={name} loading="lazy" onError={() => setFailedSrc(src)} />
      : <span aria-hidden="true">{initials?.toLocaleUpperCase('pt-BR') || <UserRound size={25} />}</span>}
  </span>;
}

