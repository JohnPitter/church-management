import React from 'react';
import { LoadingSpinner } from './LoadingSpinner';

interface LoadingStateProps {
  label?: string;
  variant?: 'inline' | 'section' | 'page';
  className?: string;
}

export function LoadingState({
  label = 'Carregando...',
  variant = 'section',
  className = ''
}: LoadingStateProps) {
  return <span role="status" className={`loading-state loading-state-${variant} ${className}`}>
    <span className="loading-state-icon">
      <LoadingSpinner size={variant === 'inline' ? 'sm' : 'md'} />
    </span>
    <span>{label}</span>
  </span>;
}

