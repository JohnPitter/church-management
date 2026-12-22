import React from 'react';
import { HomeThemedLayout } from './HomeThemedLayout';
import type { HomeLayoutProps } from './HomeThemedLayout';

export function CanvaHomeLayout(props: HomeLayoutProps) {
  return <HomeThemedLayout {...props} theme="canva" />;
}
