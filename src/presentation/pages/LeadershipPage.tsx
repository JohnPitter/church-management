import React, { useEffect, useMemo, useState } from 'react';
import { Mail, Phone, UsersRound } from 'lucide-react';
import { Leader, LEADER_ROLE_LABELS } from '@modules/content-management/leadership/domain/entities/Leader';
import { LeadershipService } from '@modules/content-management/leadership/application/services/LeadershipService';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { PageShell } from '../components/common/PageShell';
import { PersonAvatar } from '../components/common/PersonAvatar';

function LeaderCard({ leader }: { leader: Leader }) {
  return <article className="leader-card">
    <header className="leader-card-heading">
      <PersonAvatar name={leader.nome} src={leader.foto} />
      <div>
        <h2>{leader.nome}</h2>
        <p className="post-category">{leader.cargoPersonalizado || LEADER_ROLE_LABELS[leader.cargo]}</p>
      </div>
    </header>
    {leader.ministerio && <p><strong>Ministério:</strong> {leader.ministerio}</p>}
    {leader.bio && <p className="whitespace-pre-wrap">{leader.bio}</p>}
    {(leader.email || leader.telefone) && <footer className="leader-card-actions">
      {leader.email && <a className="post-read" href={`mailto:${leader.email}`} title="Enviar email">
        <Mail size={17} aria-hidden="true" /> Contato
      </a>}
      {leader.telefone && <a className="post-read" href={`tel:${leader.telefone}`} title="Ligar">
        <Phone size={17} aria-hidden="true" /> Telefone
      </a>}
    </footer>}
  </article>;
}

export function LeadershipPage() {
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loading, setLoading] = useState(true);
  const leadershipService = useMemo(() => new LeadershipService(), []);

  useEffect(() => {
    let active = true;
    leadershipService.getActiveLeaders()
      .then(data => { if (active) setLeaders(data); })
      .catch(error => console.error('Erro ao carregar a liderança:', error))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [leadershipService]);

  return <PageShell title="Liderança" subtitle="Conheça os líderes e pastores que servem nossa comunidade">
    {loading ? <LoadingState label="Carregando liderança..." /> : leaders.length === 0
      ? <EmptyState icon={UsersRound} title="Nenhum líder cadastrado" description="Em breve você conhecerá nossa equipe pastoral." />
      : <div className="leader-grid">{leaders.map(leader => <LeaderCard leader={leader} key={leader.id} />)}</div>}
  </PageShell>;
}

export default LeadershipPage;
