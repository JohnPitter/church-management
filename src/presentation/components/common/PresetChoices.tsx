import React from 'react';
import { InterfaceIcon } from './InterfaceIcon';

interface PresetChoicesProps {
  kind: 'icon' | 'color';
  options: readonly string[];
  value?: string;
  onChange: (value: string) => void;
}

export function PresetChoices({ kind, options, value, onChange }: PresetChoicesProps) {
  const isColor = kind === 'color';
  return (
    <div role="group" aria-label={isColor ? 'Cores' : 'Símbolos'} className={isColor ? 'color-choices' : 'icon-choices'}>
      {options.map(option => (
        <button
          key={option}
          type="button"
          aria-label={isColor ? 'Cor ' + option : option}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {isColor ? <span style={{ backgroundColor: option }} /> : <InterfaceIcon name={option} />}
        </button>
      ))}
    </div>
  );
}
