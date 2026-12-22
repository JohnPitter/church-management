import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { Eye, Palette, PanelsTopLeft } from 'lucide-react';
import { LoadingState } from '../components/common/LoadingState';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { HomeSettingsService } from '@modules/content-management/home-settings/application/services/HomeSettingsService';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import {
  DEFAULT_HOME_SETTINGS,
  HomeSettings,
  HomeLayoutStyle,
  HomeSectionVisibility,
  LAYOUT_STYLE_INFO,
  SECTION_INFO
} from '@modules/content-management/home-settings/domain/entities/HomeSettings';
import PageShell from '../components/common/PageShell';
import toast from 'react-hot-toast';
import { useConfirmDialog } from '../components/ConfirmDialog';

export const AdminHomeSettingsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirmDialog();
  const [homeSettings, setHomeSettings] = useState<HomeSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const busy = saving || restoring;
  const [selectedStyle, setSelectedStyle] = useState<HomeLayoutStyle>(DEFAULT_HOME_SETTINGS.layoutStyle);
  const [sectionVisibility, setSectionVisibility] = useState<HomeSectionVisibility>(DEFAULT_HOME_SETTINGS.sections);

  const homeSettingsService = new HomeSettingsService();

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const settings = await homeSettingsService.getSettings();
      setHomeSettings(settings);
      setSelectedStyle(settings.layoutStyle);
      setSectionVisibility(settings.sections);
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!currentUser?.email) return;

    try {
      setSaving(true);
      await homeSettingsService.updateSettings(
        {
          layoutStyle: selectedStyle,
          sections: sectionVisibility
        },
        currentUser.email
      );
      await loggingService.logSystem('info', 'Home settings updated', 'Settings saved', currentUser);
      toast.success('Configurações salvas com sucesso!');
      await loadSettings();
    } catch (error) {
      console.error('Error saving settings:', error);
      await loggingService.logSystem('error', 'Failed to update home settings', `Error: ${error instanceof Error ? error.message : 'Unknown error'}`, currentUser);
      toast.error('Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSection = (section: keyof HomeSectionVisibility) => {
    // Don't allow disabling required sections
    if (SECTION_INFO[section].required && sectionVisibility[section]) {
      toast.error(`A seção "${SECTION_INFO[section].name}" é obrigatória e não pode ser desativada.`);
      return;
    }

    setSectionVisibility(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const hasChanges = homeSettings && (
    homeSettings.layoutStyle !== selectedStyle ||
    (Object.keys(SECTION_INFO) as (keyof HomeSectionVisibility)[]).some(
      key => sectionVisibility[key] !== homeSettings.sections[key]
    )
  );

  const restoreDefaults = async () => {
    const confirmed = await confirm({
      title: 'Restaurar padrões',
      message: 'Tem certeza que deseja restaurar as configurações padrão?',
      variant: 'warning'
    });
    if (!confirmed) return;
    setRestoring(true);
    try {
      await homeSettingsService.resetToDefaults(currentUser?.email || 'unknown');
      await loadSettings();
      toast.success('Configurações restauradas!');
    } catch (error) {
      console.error('Erro ao restaurar configurações da home', error);
      toast.error('Erro ao restaurar configurações');
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <LoadingState label="Carregando configurações..." />
        </div>
      </div>
    );
  }

  return (
    <PageShell
      title="Configurações da Home Page"
      subtitle="Escolha o estilo visual e configure quais seções aparecem na página inicial"
    >
        {/* Layout Style Selection */}
        <div className="bg-white rounded-lg shadow p-4 sm:p-6 mb-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              <Palette className="inline-block mr-2" aria-hidden="true" />Escolha o estilo visual
            </h2>
            <p className="text-gray-600">
              Selecione o design que melhor representa sua igreja
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {Object.entries(LAYOUT_STYLE_INFO).map(([key, info]) => {
              const style = key as HomeLayoutStyle;
              const isSelected = selectedStyle === style;

              return (
                <button
                  key={style}
                  aria-pressed={isSelected}
                  disabled={busy}
                  onClick={() => setSelectedStyle(style)}
                  className={`
                    relative p-6 rounded-xl border-2 transition-all duration-200
                    ${isSelected
                      ? 'border-indigo-600 bg-indigo-50 shadow-sm'
                      : 'border-gray-200 hover:border-indigo-300 hover:shadow-md'
                    }
                  `}
                >
                  {/* Selected badge */}
                  {isSelected && (
                    <div className="absolute top-4 right-4 bg-indigo-600 text-white rounded-full p-2">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}

                  {/* Icon */}
                  <div className="text-6xl mb-4"><InterfaceIcon name={info.icon} /></div>

                  {/* Name */}
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {info.name}
                  </h3>

                  {/* Description */}
                  <p className="text-sm text-gray-600 mb-4">
                    {info.description}
                  </p>

                  {/* Characteristics */}
                  <ul className="space-y-1 text-left">
                    {info.characteristics.map((char, idx) => (
                      <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                        <span className="text-green-500 mt-0.5"><InterfaceIcon name="check" /></span>
                        <span>{char}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Color palette */}
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <p className="text-xs text-gray-600 mb-2">Paleta de cores:</p>
                    <div className="flex gap-2">
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          backgroundColor: info.colors.primary,
                          borderRadius: '6px',
                          border: '2px solid #e5e7eb',
                          boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
                        }}
                        title="Cor primária"
                      />
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          backgroundColor: info.colors.secondary,
                          borderRadius: '6px',
                          border: '2px solid #e5e7eb',
                          boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
                        }}
                        title="Cor secundária"
                      />
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          backgroundColor: info.colors.accent,
                          borderRadius: '6px',
                          border: '2px solid #e5e7eb',
                          boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
                        }}
                        title="Cor de destaque"
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section Visibility Configuration */}
        <div className="bg-white rounded-xl shadow-sm p-4 sm:p-8 mb-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              <PanelsTopLeft className="inline-block mr-2" aria-hidden="true" />Configure as seções visíveis
            </h2>
            <p className="text-gray-600">
              Ative ou desative as seções que aparecem na página inicial
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(SECTION_INFO).map(([key, info]) => {
              const section = key as keyof HomeSectionVisibility;
              const isEnabled = sectionVisibility[section];
              const isRequired = info.required;

              return (
                <button
                  key={section}
                  type="button"
                  role="switch"
                  aria-checked={Boolean(isEnabled)}
                  aria-label={info.name}
                  aria-describedby={'section-' + section}
                  disabled={isRequired || busy}
                  className="home-section-switch"
                  onClick={() => handleToggleSection(section)}
                >
                  <span>
                    <strong>{info.name}</strong>
                    {isRequired && <span className="ml-2 text-xs">Obrigatória</span>}
                    <span id={'section-' + section} className="block mt-1 text-sm">{info.description}</span>
                  </span>
                  <span aria-hidden="true" className="switch-track" />
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-start gap-3">
              <div className="text-2xl"><InterfaceIcon name="lightbulb" /></div>
              <div>
                <p className="text-sm text-blue-900">
                  <strong>Dica:</strong> Seções marcadas como "Obrigatória" são essenciais para a experiência
                  do usuário e não podem ser desativadas. Você pode personalizar o conteúdo delas após salvar.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Info */}
        <div className="home-settings-preview">
          <div className="flex flex-col sm:flex-row items-start gap-4">
            <span className="modern-icon"><Eye size={23} aria-hidden="true" /></span>
            <div className="flex-1">
              <h3 className="text-2xl font-bold mb-2">Prévia da página inicial</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm opacity-90 mb-1">Estilo Selecionado:</p>
                  <p className="text-lg font-semibold">
                    <InterfaceIcon name={LAYOUT_STYLE_INFO[selectedStyle].icon} /> {LAYOUT_STYLE_INFO[selectedStyle].name}
                  </p>
                </div>
                <div>
                  <p className="text-sm opacity-90 mb-1">Seções Ativas:</p>
                  <p className="text-lg font-semibold">
                    {Object.values(sectionVisibility).filter(Boolean).length} de {Object.keys(sectionVisibility).length}
                  </p>
                </div>
              </div>
              <p className="text-sm opacity-90">
                Após salvar, visite a página inicial para ver as mudanças aplicadas.
              </p>
            </div>
          </div>
        </div>

        <div className="home-settings-actions">
          <a href="/"><InterfaceIcon name="arrowLeft" /> Voltar para Home</a>
          <span role="status">{hasChanges && !busy && 'Alterações não salvas'}</span>
          <button onClick={restoreDefaults} disabled={busy} aria-busy={restoring}>
            <InterfaceIcon name="refreshCw" /> {restoring ? 'Restaurando…' : 'Restaurar Padrões'}
          </button>
          <button onClick={handleSaveSettings} disabled={busy} aria-busy={saving} className="screen-primary">
            {saving ? <><InterfaceIcon name="hourglass" /> Salvando...</> : <><InterfaceIcon name="save" /> Salvar Configurações</>}
          </button>
        </div>

        {homeSettings && (
          <div className="mt-6 text-center text-sm text-gray-500">
            Última atualização: {homeSettings.updatedAt.toLocaleString('pt-BR')}
            {homeSettings.updatedBy && ` por ${homeSettings.updatedBy}`}
          </div>
        )}
    </PageShell>
  );
};

export default AdminHomeSettingsPage;
