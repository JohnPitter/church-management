import React from 'react';
import type { HomeSectionVisibility } from '@modules/content-management/home-settings/domain/entities/HomeSettings';
import type { BibleVerse } from '@/data/verses';
import { HomeHero } from './HomeHero';
import { HomeQuickActions } from './HomeQuickActions';
import { HomeCommunitySections } from './HomeCommunitySections';
import { HomeClosingSections } from './HomeClosingSections';
import { HomeStatistics } from './HomeInstitutionalHighlights';

export interface HomeLayoutProps {
  sections: HomeSectionVisibility;
  verseOfDay: BibleVerse;
}

export function HomeThemedLayout({ theme, sections, verseOfDay }: HomeLayoutProps & { theme: 'canva' | 'apple' | 'enterprise' }) {
  return <div className={`home-page home-page-${theme}`}>
    {sections.hero && <HomeHero theme={theme} />}
    {sections.quickActions && <HomeQuickActions theme={theme} />}
    {theme === 'enterprise' && sections.statistics && <HomeStatistics />}
    <HomeCommunitySections theme={theme} sections={sections} verseOfDay={verseOfDay} />
    <HomeClosingSections theme={theme} sections={sections} />
  </div>;
}

