import React from 'react';
import { HomeThemedLayout } from './HomeThemedLayout';
import type { HomeLayoutProps } from './HomeThemedLayout';

export function EnterpriseHomeLayout(props: HomeLayoutProps) {
  return <HomeThemedLayout {...props} theme="enterprise" />;
}
