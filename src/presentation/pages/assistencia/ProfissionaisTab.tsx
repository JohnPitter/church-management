import React, { useEffect, useMemo, useState } from 'react';
import {
  HiAcademicCap,
  HiClipboardDocumentList,
  HiCurrencyDollar,
  HiEnvelope,
  HiPhone,
  HiPlus,
  HiUserGroup
} from 'react-icons/hi2';
import {
  AssistenciaEntity,
  ProfissionalAssistencia,
  StatusProfissional
} from '@modules/assistance/assistencia/domain/entities/Assistencia';
import { ProfissionalAssistenciaService } from '@modules/assistance/assistencia/application/services/AssistenciaService';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import ProfissionalAssistenciaModal from '../../components/ProfissionalAssistenciaModal';
import { useAuth } from '../../contexts/AuthContext';

interface ProfissionaisTabProps {
  /** Chamado após criar/editar profissional (ex.: recarregar estatísticas). */
  onChanged?: () => void;
}

/** Aba "Profissionais" da Secretaria de Assistência: cadastro, dias e horários dos profissionais. */
const ProfissionaisTab: React.FC<ProfissionaisTabProps> = ({ onChanged }) => {
  const { currentUser } = useAuth();
  const profissionalService = useMemo(() => new ProfissionalAssistenciaService(), []);

  const [profissionais, setProfissionais] = useState<ProfissionalAssistencia[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProfissional, setSelectedProfissional] = useState<ProfissionalAssistencia | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await profissionalService.getAllProfissionais();
        setProfissionais(data);
      } catch (error) {
        console.error('Error loading profissionais:', error);
      }
    };
    void load();
  }, [profissionalService]);

  const openModal = (profissional: ProfissionalAssistencia | null, mode: 'create' | 'edit' | 'view') => {
    setSelectedProfissional(profissional);
    setModalMode(mode);
    setIsModalOpen(true);
  };

  const handleSaveProfissional = async (profissional: ProfissionalAssistencia) => {
    if (modalMode === 'create') {
      setProfissionais(prev => [profissional, ...prev]);
      await loggingService.logDatabase('info', 'Professional created', `Name: ${profissional.nome}, ID: ${profissional.id}`, currentUser as any);
    } else if (modalMode === 'edit') {
      setProfissionais(prev => prev.map(p => p.id === profissional.id ? profissional : p));
      await loggingService.logDatabase('info', 'Professional updated', `Name: ${profissional.nome}, ID: ${profissional.id}`, currentUser as any);
    }
    onChanged?.();
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-medium text-gray-900">Profissionais Cadastrados</h3>
        <button
          onClick={() => openModal(null, 'create')}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <HiPlus className="w-5 h-5" />
          Novo Profissional
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {profissionais.map((profissional) => (
          <div key={profissional.id} className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-lg font-medium text-gray-900">{profissional.nome}</h4>
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                profissional.status === StatusProfissional.Ativo
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {profissional.status === StatusProfissional.Ativo ? 'Ativo' : 'Inativo'}
              </span>
            </div>

            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center">
                <HiAcademicCap className="w-4 h-4 mr-2 text-blue-500" />
                {AssistenciaEntity.formatarTipoAssistencia(profissional.especialidade)}
              </div>
              <div className="flex items-center">
                <HiClipboardDocumentList className="w-4 h-4 mr-2 text-gray-500" />
                {profissional.registroProfissional}
              </div>
              <div className="flex items-center">
                <HiPhone className="w-4 h-4 mr-2 text-green-500" />
                {profissional.telefone}
              </div>
              <div className="flex items-center">
                <HiEnvelope className="w-4 h-4 mr-2 text-purple-500" />
                {profissional.email}
              </div>
              {profissional.valorConsulta && (
                <div className="flex items-center">
                  <HiCurrencyDollar className="w-4 h-4 mr-2 text-yellow-600" />
                  R$ {profissional.valorConsulta.toFixed(2)}
                </div>
              )}
            </div>

            <div className="mt-4 flex space-x-2">
              <button
                onClick={() => openModal(profissional, 'view')}
                className="flex-1 bg-gray-100 text-gray-700 px-3 py-2 rounded-md text-sm hover:bg-gray-200 transition-colors"
              >
                Ver
              </button>
              <button
                onClick={() => openModal(profissional, 'edit')}
                className="flex-1 bg-blue-100 text-blue-700 px-3 py-2 rounded-md text-sm hover:bg-blue-200 transition-colors"
              >
                Editar
              </button>
            </div>
          </div>
        ))}
      </div>

      {profissionais.length === 0 && (
        <div className="text-center py-12">
          <div className="flex justify-center mb-4">
            <HiUserGroup className="w-16 h-16 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum profissional encontrado</h3>
          <p className="text-gray-500">Clique em "Novo Profissional" para cadastrar o primeiro profissional</p>
        </div>
      )}

      <ProfissionalAssistenciaModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveProfissional}
        profissional={selectedProfissional}
        mode={modalMode}
      />
    </div>
  );
};

export default ProfissionaisTab;
