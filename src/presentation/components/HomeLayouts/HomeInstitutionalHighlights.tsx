import React, { useId } from 'react';
import { CalendarDays, HandHeart, HeartHandshake, Quote, Users } from 'lucide-react';

const statistics = [
  { value: '2.500+', label: 'Membros Ativos', icon: Users },
  { value: '15', label: 'Projetos Sociais', icon: HeartHandshake },
  { value: '38+', label: 'Anos de História', icon: CalendarDays },
  { value: '10k+', label: 'Vidas Transformadas', icon: HandHeart }
];

const testimonials = [
  { text: 'Esta comunidade transformou minha vida completamente. Encontrei não apenas fé, mas uma família.', author: 'Maria Silva' },
  { text: 'Os projetos sociais me deram propósito e a oportunidade de fazer a diferença na vida de muitos.', author: 'João Santos' }
];

export function HomeStatistics() {
  const heading = useId();
  return <section className="home-community home-community-enterprise home-resource-section" aria-labelledby={heading}>
    <div className="home-section-heading">
      <h2 id={heading}>Nossa Comunidade em Números</h2>
      <p>Valores ilustrativos</p>
    </div>
    <dl className="home-resource-grid">
      {statistics.map(({ value, label, icon: Icon }) => <div key={label} className="home-stat-card">
        <span className="modern-icon"><Icon size={22} aria-hidden="true" /></span>
        <dt>{label}</dt><dd>{value}</dd>
      </div>)}
    </dl>
  </section>;
}

export function HomeTestimonials() {
  const heading = useId();
  return <section className="home-resource-section" aria-labelledby={heading}>
    <div className="home-section-heading">
      <h2 id={heading}>Histórias que Inspiram</h2>
      <p>Depoimentos ilustrativos</p>
    </div>
    <div className="home-testimonials-grid">
      {testimonials.map(({ text, author }) => <figure className="home-testimonial" key={author}>
        <Quote aria-hidden="true" size={24} />
        <blockquote>{text}</blockquote>
        <figcaption>— {author}</figcaption>
      </figure>)}
    </div>
  </section>;
}

