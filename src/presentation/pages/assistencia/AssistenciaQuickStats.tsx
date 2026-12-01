import React, { useCallback, useEffect, useState } from 'react';
import { HiCalendar, HiCalendarDays, HiCheckCircle, HiUserGroup } from 'react-icons/hi2';
import { StatusAgendamento, TipoAssistencia } from '@modules/assistance/assistencia/domain/entities/Assistencia';
import { AgendamentoAssistenciaService, ProfissionalAssistenciaService } from '@modules/assistance/assistencia/application/services/AssistenciaService';

export interface AssistenciaStatistics {
  totalAgendamentos: number;
  agendamentosHoje: number;
  agendamentosSemana: number;
  totalProfissionais: number;
  profissionaisAtivos: number;
  porTipo: Record<TipoAssistencia, number>;
  porStatus: Record<StatusAgendamento, number>;
}

const EMPTY_STATISTICS: AssistenciaStatistics = {
  totalAgendamentos: 0,
  agendamentosHoje: 0,
  agendamentosSemana: 0,
  totalProfissionais: 0,
  profissionaisAtivos: 0,
  porTipo: {} as Record<TipoAssistencia, number>,
  porStatus: {} as Record<StatusAgendamento, number>
};

/** Estatísticas de agendamentos/profissionais compartilhadas por Secretaria e Coordenação. */
export const useAssistenciaStatistics = () => {
  const [statistics, setStatistics] = useState<AssistenciaStatistics>(EMPTY_STATISTICS);

  const reload = useCallback(async () => {
    try {
      const agendamentoService = new AgendamentoAssistenciaService();
      const profissionalService = new ProfissionalAssistenciaService();
      const [agendamentoStats, profissionalStats] = await Promise.all([
        agendamentoService.getStatistics(),
        profissionalService.getStatistics()
      ]);

      setStatistics({
        totalAgendamentos: agendamentoStats.totalAgendamentos,
        agendamentosHoje: agendamentoStats.agendamentosHoje,
        agendamentosSemana: agendamentoStats.agendamentosSemana,
        totalProfissionais: profissionalStats.totalProfissionais,
        profissionaisAtivos: profissionalStats.totalAtivos,
        porTipo: agendamentoStats.porTipo,
        porStatus: agendamentoStats.porStatus
      });
    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { statistics, reload };
};

const AssistenciaQuickStats: React.FC<{ statistics: AssistenciaStatistics }> = ({ statistics }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center">
        <div className="flex-shrink-0 p-3 bg-blue-100 rounded-lg">
          <HiCalendar className="w-7 h-7 text-blue-600" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">Total Agendamentos</p>
          <p className="text-2xl font-semibold text-gray-900">{statistics.totalAgendamentos}</p>
        </div>
      </div>
    </div>

    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center">
        <div className="flex-shrink-0 p-3 bg-indigo-100 rounded-lg">
          <HiCalendarDays className="w-7 h-7 text-indigo-600" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">Hoje</p>
          <p className="text-2xl font-semibold text-blue-600">{statistics.agendamentosHoje}</p>
        </div>
      </div>
    </div>

    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center">
        <div className="flex-shrink-0 p-3 bg-purple-100 rounded-lg">
          <HiUserGroup className="w-7 h-7 text-purple-600" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">Profissionais</p>
          <p className="text-2xl font-semibold text-gray-900">{statistics.totalProfissionais}</p>
        </div>
      </div>
    </div>

    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center">
        <div className="flex-shrink-0 p-3 bg-green-100 rounded-lg">
          <HiCheckCircle className="w-7 h-7 text-green-600" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">Ativos</p>
          <p className="text-2xl font-semibold text-green-600">{statistics.profissionaisAtivos}</p>
        </div>
      </div>
    </div>
  </div>
);

export default AssistenciaQuickStats;
