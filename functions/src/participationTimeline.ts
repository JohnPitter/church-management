import { Timestamp } from 'firebase-admin/firestore';

interface Period { startedAt: Timestamp; endedAt?: Timestamp }
export function participationTimeline(periods: Period[], registrations: Timestamp[]) {
  const months = new Map<string, { starts: number; ends: number; requests: number }>();
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' });
  function count(time: Timestamp | undefined, key: 'starts' | 'ends' | 'requests') {
    if (!(time instanceof Timestamp)) return;
    const month = format.format(time.toDate());
    const values = months.get(month) || { starts: 0, ends: 0, requests: 0 };
    values[key]++;
    months.set(month, values);
  }
  for (const date of registrations) count(date, 'requests');
  for (const period of periods) {
    count(period.startedAt, 'starts');
    count(period.endedAt, 'ends');
  }
  let active = 0;
  return [...months.keys()].sort().map(month => {
    const values = months.get(month)!;
    const exposed = active + values.starts;
    active = Math.max(0, exposed - values.ends);
    const exitRate = exposed ? Math.round(1000 * values.ends / exposed) / 10 : null;
    return { month, ...values, active, exitRate, retained: exitRate === null ? null : Math.round((100 - exitRate) * 10) / 10 };
  }).reverse();
}
