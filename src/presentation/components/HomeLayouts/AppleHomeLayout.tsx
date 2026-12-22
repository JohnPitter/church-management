import React from 'react';
import { HomeThemedLayout } from './HomeThemedLayout';
import type { HomeLayoutProps } from './HomeThemedLayout';

export function AppleHomeLayout(props: HomeLayoutProps) {
  return <HomeThemedLayout {...props} theme="apple" />;
}
