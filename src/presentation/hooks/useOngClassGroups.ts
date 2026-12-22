import { useEffect, useState } from 'react';
import { pedagogyService } from '@modules/pedagogy/application/services/PedagogyService';
import { PedagogyOrganization } from '@modules/pedagogy/domain/entities/Pedagogy';

export function useOngClassGroups() {
  const [groups, setGroups] = useState<string[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    pedagogyService.listRosters(PedagogyOrganization.ONG).then(rosters => {
      if (active) setGroups(rosters.map(roster => roster.classGroup));
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  return { groups, error };
}
