import { StatusAgendamento, TipoAssistencia } from '@modules/assistance/assistencia/domain/entities/Assistencia';

export const getAgendamentoStatusColor = (status: StatusAgendamento): string => {
  switch (status) {
    case StatusAgendamento.Agendado:
      return 'bg-blue-100 text-blue-800';
    case StatusAgendamento.Confirmado:
      return 'bg-green-100 text-green-800';
    case StatusAgendamento.EmAndamento:
      return 'bg-yellow-100 text-yellow-800';
    case StatusAgendamento.Concluido:
      return 'bg-gray-100 text-gray-800';
    case StatusAgendamento.Cancelado:
      return 'bg-red-100 text-red-800';
    case StatusAgendamento.Remarcado:
      return 'bg-purple-100 text-purple-800';
    case StatusAgendamento.Faltou:
      return 'bg-orange-100 text-orange-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

export const getTipoAssistenciaColor = (tipo: TipoAssistencia | string): string => {
  switch (tipo) {
    case TipoAssistencia.Psicologica:
      return 'bg-blue-100 text-blue-800';
    case TipoAssistencia.Social:
      return 'bg-green-100 text-green-800';
    case TipoAssistencia.Juridica:
      return 'bg-purple-100 text-purple-800';
    case TipoAssistencia.Medica:
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};
