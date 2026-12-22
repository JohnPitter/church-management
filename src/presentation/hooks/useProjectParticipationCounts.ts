import { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';

interface Count { projectId: string; enrollments: number; registrations: number; pending: number }

export function useProjectParticipationCounts(projectIds: string[], enabled: boolean) {
  const [counts, setCounts] = useState<Record<string, Count>>({});
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([...projectIds].sort());
  useEffect(() => {
    let active = true;
    if (!enabled) { setCounts({}); return () => { active = false; }; }
    const ids = JSON.parse(key) as string[];
    const batches: string[][] = [];
    for (let index = 0; index < ids.length; index += 50) batches.push(ids.slice(index, index + 50));
    const call = httpsCallable<{ action: string; projectIds: string[] }, { counts: Count[] }>(functions, 'projectEnrollments');
    Promise.all(batches.map(projectIds => call({ action: 'counts', projectIds }))).then(results => {
      if (active) setCounts(Object.fromEntries(results.flatMap(result => result.data.counts).map(count => [count.projectId, count])));
    }).catch(error => { console.error('Erro ao carregar participação nos projetos:', error); if (active) setCounts({}); });
    return () => { active = false; };
  }, [key, enabled, version]);
  return { counts, refresh: () => setVersion(value => value + 1) };
}
