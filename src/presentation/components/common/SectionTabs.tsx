import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { InterfaceIcon } from './InterfaceIcon';

interface SectionTab<T extends string | number> {
  id: T;
  label: string;
  icon: LucideIcon | string;
}

export function SectionTabs<T extends string | number>({ items, active, onChange, label, tabList = false, sidebar = false, disabled = false }: {
  items: readonly SectionTab<T>[];
  active: T;
  onChange: (id: T) => void;
  label: string;
  tabList?: boolean;
  sidebar?: boolean;
  disabled?: boolean;
}) {
  return <nav className={sidebar ? 'section-tabs section-tabs-sidebar' : 'section-tabs'}
    aria-label={label} role={tabList ? 'tablist' : undefined}>
    {items.map(({ id, label: title, icon: Icon }) => (
      <button key={id} type="button" disabled={disabled} role={tabList ? 'tab' : undefined}
        aria-pressed={tabList ? undefined : id === active}
        aria-selected={tabList ? id === active : undefined}
        onClick={() => onChange(id)}>
        {typeof Icon === 'string' ? <InterfaceIcon name={Icon} /> : <Icon size={18} aria-hidden="true" />}
        <span>{title}</span>
      </button>
    ))}
  </nav>;
}

