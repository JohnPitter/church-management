import React from 'react';
import { ActivityLinkOption } from '../hooks/useActivityLinks';

interface Props {
  value: string;
  onChange: (value: string) => void;
  programs: ActivityLinkOption[];
  projects: ActivityLinkOption[];
  label: string;
  emptyLabel: string;
  disabled?: boolean;
}

export function ActivityLinkSelect({ value, onChange, programs, projects, label, emptyLabel, disabled }: Props) {
  return <label className="block text-sm font-medium text-gray-700">{label}
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled} className="block w-full mt-2 px-3 py-2 border border-gray-300 rounded-md">
      <option value="">{emptyLabel}</option>
      <optgroup label="Programas">{programs.map(item => <option key={item.id} value={'program:' + item.id}>{item.name}</option>)}</optgroup>
      <optgroup label="Projetos">{projects.map(item => <option key={item.id} value={'project:' + item.id}>{item.name}</option>)}</optgroup>
      {value && ![...programs.map(item => 'program:' + item.id), ...projects.map(item => 'project:' + item.id)].includes(value)
        && <option value={value}>Vínculo indisponível</option>}
    </select>
  </label>;
}
