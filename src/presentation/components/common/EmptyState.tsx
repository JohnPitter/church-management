import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  children?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, children }: EmptyStateProps) {
  return <div className="screen-empty empty-state">
    <span className="modern-icon"><Icon size={25} aria-hidden="true" /></span>
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {children}
  </div>;
}

