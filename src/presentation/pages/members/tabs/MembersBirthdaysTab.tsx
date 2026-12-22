import React from 'react';
import { Cake, CalendarDays } from 'lucide-react';
import type { Member } from '@/domain/entities/Member';

interface MembersBirthdaysTabProps {
  birthdays: Member[];
  calculateAge: (birthDate: Date) => number;
}

export function MembersBirthdaysTab({ birthdays, calculateAge }: MembersBirthdaysTabProps) {
  const month = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  return <section aria-labelledby="members-birthdays" className="member-birthdays">
    <div className="forum-category-banner">
      <span className="modern-icon"><CalendarDays size={22} aria-hidden="true" /></span>
      <h2 id="members-birthdays">Aniversários deste Mês ({month})</h2>
    </div>
    {!birthdays.length ? <div className="screen-empty"><Cake size={27} aria-hidden="true" />
      <p>Nenhum aniversário este mês.</p></div> : <ul className="forum-categories">
      {birthdays.map(member => {
        const date = new Date(member.birthDate);
        return <li className="birthday-card" key={member.id}>
          <span className="birthday-day">{date.getDate()}</span>
          <div><h3>{member.name}</h3><p>{date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })} · {calculateAge(member.birthDate)} anos</p></div>
          <Cake size={20} aria-hidden="true" />
        </li>;
      })}
    </ul>}
  </section>;
}
