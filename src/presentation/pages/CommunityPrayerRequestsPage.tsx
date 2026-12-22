import { HandHeart, Heart, Plus } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { PersonAvatar } from '../components/common/PersonAvatar';
import { LoadingState } from '../components/common/LoadingState';
// Presentation Page - Community Prayer Requests
// Membros veem pedidos dos últimos 7 dias e marcam "orei" (curtida)

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { PageShell } from '../components/common/PageShell';
import { PrayerRequestService } from '@modules/church-management/prayer-requests/application/services/PrayerRequestService';
import {
  PrayerRequest,
  PrayerRequestStatus
} from '@modules/church-management/prayer-requests/domain/entities/PrayerRequest';

const DAYS_WINDOW = 7;

const statusLabel: Record<PrayerRequestStatus, string> = {
  [PrayerRequestStatus.Pending]: 'Novo',
  [PrayerRequestStatus.Approved]: 'Em oração',
  [PrayerRequestStatus.Praying]: 'Em oração',
  [PrayerRequestStatus.Answered]: 'Respondido',
  [PrayerRequestStatus.Rejected]: 'Rejeitado'
};

const statusClass: Record<PrayerRequestStatus, string> = {
  [PrayerRequestStatus.Pending]: 'bg-amber-100 text-amber-800',
  [PrayerRequestStatus.Approved]: 'bg-sky-100 text-sky-800',
  [PrayerRequestStatus.Praying]: 'bg-blue-100 text-blue-800',
  [PrayerRequestStatus.Answered]: 'bg-purple-100 text-purple-800',
  [PrayerRequestStatus.Rejected]: 'bg-red-100 text-red-800'
};

function PrayerCard({ request, userKey, busy, onPray }: {
  request: PrayerRequest;
  userKey: string;
  busy: boolean;
  onPray: () => void;
}) {
  const prayedBy = request.prayedBy || [];
  const iPrayed = Boolean(userKey && prayedBy.includes(userKey));
  const displayName = request.isAnonymous ? 'Anônimo' : request.name || 'Irmão(ã)';
  const date = new Date(request.createdAt);
  const count = prayedBy.length;

  return <article className="prayer-card">
    <header className="prayer-card-heading">
      <PersonAvatar name={request.isAnonymous ? '' : displayName} />
      <div><h2>{displayName}</h2><time dateTime={date.toISOString()}>
        {date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}
      </time></div>
      <div className="prayer-badges">
        {request.isUrgent && <span className="bg-red-100 text-red-800">Urgente</span>}
        <span className={statusClass[request.status]}>{statusLabel[request.status] || request.status}</span>
      </div>
    </header>
    <p className="whitespace-pre-wrap">{request.request}</p>
    <footer className="prayer-card-actions">
      <span>{count === 0 ? 'Ninguém orou ainda' : count === 1 ? '1 pessoa está orando' : `${count} pessoas estão orando`}</span>
      <button type="button" className="prayer-toggle" aria-pressed={iPrayed} disabled={busy || !userKey}
        title={iPrayed ? 'Remover seu “orei”' : 'Registrar que você orou'} onClick={onPray}>
        <Heart size={17} fill={iPrayed ? 'currentColor' : 'none'} aria-hidden="true" /> {iPrayed ? 'Orei' : 'Orar'}
      </button>
    </footer>
  </article>;
}

export const CommunityPrayerRequestsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const prayerService = useMemo(() => new PrayerRequestService(), []);
  const [requests, setRequests] = useState<PrayerRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const userKey = currentUser?.email || currentUser?.id || '';

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      const data = await prayerService.getCommunityPrayerRequests(DAYS_WINDOW);
      setRequests(data);
    } catch (error) {
      console.error('Error loading community prayer requests:', error);
      toast.error('Não foi possível carregar os pedidos de oração');
    } finally {
      setLoading(false);
    }
  }, [prayerService]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleTogglePray = async (request: PrayerRequest) => {
    if (!userKey) {
      toast.error('Faça login para registrar sua oração');
      return;
    }

    const already = (request.prayedBy || []).includes(userKey);
    // Otimista
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== request.id) return r;
        const prayedBy = already
          ? (r.prayedBy || []).filter((e) => e !== userKey)
          : [...(r.prayedBy || []), userKey];
        return { ...r, prayedBy };
      })
    );

    try {
      setProcessingId(request.id);
      const nowPraying = await prayerService.togglePrayedBy(request.id, userKey);
      toast.success(nowPraying ? 'Você está orando por este pedido' : 'Registro de oração removido');
    } catch (error) {
      console.error('Error toggling prayer:', error);
      toast.error('Não foi possível registrar a oração');
      // Reverte otimista
      await loadRequests();
    } finally {
      setProcessingId(null);
    }
  };

  return <PageShell title="Pedidos de Oração" subtitle={`Acompanhe os pedidos dos últimos ${DAYS_WINDOW} dias.`}
    actions={<Link to="/prayer" className="screen-primary"><Plus size={18} aria-hidden="true" /> Enviar pedido</Link>}>
    {loading ? <LoadingState label="Carregando pedidos..." /> : requests.length === 0
      ? <EmptyState icon={HandHeart} title="Nenhum pedido recente"
          description={`Ainda não há pedidos de oração nos últimos ${DAYS_WINDOW} dias.`}>
          <Link to="/prayer" className="post-read">Seja o primeiro a enviar um pedido</Link>
        </EmptyState>
      : <div className="prayer-feed">{requests.map(request => <PrayerCard key={request.id} request={request}
          userKey={userKey} busy={processingId === request.id} onPray={() => void handleTogglePray(request)} />)}</div>}
  </PageShell>;
};

export default CommunityPrayerRequestsPage;
