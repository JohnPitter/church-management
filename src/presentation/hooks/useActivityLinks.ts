import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase';

export interface ActivityLinkOption { id: string; name: string; programId?: string }

export function useActivityLinks() {
  const [programs, setPrograms] = useState<ActivityLinkOption[]>([]);
  const [projects, setProjects] = useState<ActivityLinkOption[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getDocs(collection(db, 'institutionalPrograms')), getDocs(collection(db, 'projects'))])
      .then(([programSnapshot, projectSnapshot]) => {
        if (!active) return;
        setPrograms(programSnapshot.docs.map(doc => ({ id: doc.id, name: String(doc.data().name || '') })));
        setProjects(projectSnapshot.docs.map(doc => ({ id: doc.id, name: String(doc.data().name || ''), programId: doc.data().programId })));
      }).catch(reason => {
        console.error('Erro ao carregar vínculos de atividades:', reason);
        if (active) setError(true);
      });
    return () => { active = false; };
  }, []);
  return { programs, projects, error };
}
