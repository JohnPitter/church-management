import { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';

/** Totais de execução em centavos, por projeto. Ausência de `totals` indica carregamento, falha ou falta de permissão. */
export function useProjectExecutionTotals(enabled: boolean) {
  const [state, setState] = useState<{ totals?: Record<string, number>; failed: boolean }>({ failed: false });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!enabled) { setState({ failed: false }); return; }
    let active = true;
    httpsCallable<object, { totals: Record<string, number> }>(functions, 'projectExecution')({ action: 'totals' })
      .then(({ data }) => { if (active) setState({ totals: data.totals, failed: false }); })
      .catch(error => { console.error('Erro ao carregar valores de execução:', error); if (active) setState({ failed: true }); });
    return () => { active = false; };
  }, [enabled, version]);
  return { ...state, refresh: () => setVersion(value => value + 1) };
}
