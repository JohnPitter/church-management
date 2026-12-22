import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface InstitutionalHeaderProps {
  title: string;
  subtitle: React.ReactNode;
  icon: LucideIcon;
}

export function InstitutionalHeader({ title, subtitle, icon: Icon }: InstitutionalHeaderProps) {
  return <header className="institutional-header">
    <div className="institutional-inner">
      <Link to="/" className="institutional-back"><ArrowLeft size={17} aria-hidden="true" /> Página inicial</Link>
      <div className="institutional-title">
        <span className="modern-icon"><Icon size={25} aria-hidden="true" /></span>
        <div><h1>{title}</h1><p>{subtitle}</p></div>
      </div>
    </div>
  </header>;
}

