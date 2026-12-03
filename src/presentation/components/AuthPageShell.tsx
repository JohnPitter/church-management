// Presentation Component - Shell for public auth pages (forgot/reset password)
// Applies the theme chosen by the admin (logo, church name, primary color).

import React from 'react';
import { useOptionalSettings } from '../contexts/SettingsContext';

export const DEFAULT_PRIMARY_COLOR = '#2563EB';

export const useBranding = () => {
  const settings = useOptionalSettings()?.settings ?? null;
  return {
    churchName: settings?.churchName || 'Igreja',
    logoURL: settings?.logoURL,
    primaryColor: settings?.primaryColor || DEFAULT_PRIMARY_COLOR
  };
};

interface AuthPageShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const AuthPageShell: React.FC<AuthPageShellProps> = ({ title, subtitle, children }) => {
  const { churchName, logoURL, primaryColor } = useBranding();

  return (
    <div
      className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8"
      style={{ background: `linear-gradient(135deg, ${primaryColor}1A, ${primaryColor}40)` }}
    >
      <div className="max-w-md w-full space-y-8">
        <div className="bg-white rounded-lg shadow-xl p-8">
          <div className="text-center">
            {logoURL && (
              <img src={logoURL} alt={churchName} className="h-16 w-auto mx-auto mb-3 object-contain" />
            )}
            <p className="text-sm font-semibold mb-2" style={{ color: primaryColor }}>
              {churchName}
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{title}</h1>
            {subtitle && <p className="text-sm text-gray-600">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};
