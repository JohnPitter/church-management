import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface ScreenMetric {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: 'positive' | 'negative' | 'pending';
}

export function ScreenMetrics({ items }: { items: ScreenMetric[] }) {
  return <dl className="screen-metrics">
    {items.map(({ label, value, icon: Icon, tone }) => <div className="screen-metric" key={label} data-tone={tone}>
      <span className="modern-icon"><Icon size={21} aria-hidden="true" /></span>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>)}
  </dl>;
}

