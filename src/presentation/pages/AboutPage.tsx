import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { Church } from 'lucide-react';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
// Presentation Page - About Us
// Public institutional page with church/organization information
// Statistics and content are configurable via Admin Settings

import React from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';

// Default values when settings are not configured
const defaultStatistics = [
  { value: '10+', label: 'Anos de História', icon: '📅' },
  { value: '100+', label: 'Membros Ativos', icon: '👥' },
  { value: '5+', label: 'Ministérios', icon: '⛪' },
  { value: '500+', label: 'Vidas Impactadas', icon: '❤️' }
];

const defaultMission = 'Nossa igreja tem como missão transformar vidas através do amor de Deus, promovendo comunhão, discipulado e serviço à comunidade. Acreditamos que cada pessoa é especial e tem um propósito único a ser descoberto e desenvolvido.';

const defaultVision = 'Ser uma igreja relevante, que impacta positivamente a sociedade através do evangelho de Jesus Cristo, formando discípulos que façam a diferença em suas famílias, trabalho e comunidade.';

export const AboutPage: React.FC = () => {
  const { settings, loading } = useSettings();
  const _churchName = settings?.churchName || 'Nossa Igreja';

  // Get configurable content from settings
  const mission = settings?.about?.mission || defaultMission;
  const vision = settings?.about?.vision || defaultVision;
  const statistics = settings?.about?.statistics || defaultStatistics;

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="institutional-screen screen-shell">
      <InstitutionalHeader title="Sobre Nós" subtitle="Conheça nossa história, missão e valores" icon={Church} />

      {/* Mission Section */}
      <section className="py-10 md:py-14 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Nossa Missão
              </h2>
              <div className="w-16 h-1 surface-strong mx-auto rounded-full"></div>
            </div>
            <div className="surface-soft rounded-2xl p-6 md:p-10">
              <p className="text-lg md:text-xl text-gray-700 leading-relaxed text-center">
                {mission}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-10 md:py-14 bg-gray-50">
        <div className="container mx-auto px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Nossos Valores
              </h2>
              <div className="w-16 h-1 surface-strong mx-auto rounded-full"></div>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                {
                  icon: '❤️',
                  title: 'Amor',
                  description: 'O amor é a base de tudo o que fazemos. Amamos a Deus e ao próximo como a nós mesmos.'
                },
                {
                  icon: '🤝',
                  title: 'Comunhão',
                  description: 'Valorizamos o relacionamento entre irmãos, construindo uma família espiritual unida.'
                },
                {
                  icon: '📖',
                  title: 'Palavra',
                  description: 'A Bíblia é nossa única regra de fé e prática, guiando todas as nossas decisões.'
                },
                {
                  icon: '🙏',
                  title: 'Oração',
                  description: 'Cultivamos uma vida de intimidade com Deus através da oração constante.'
                },
                {
                  icon: '🌱',
                  title: 'Discipulado',
                  description: 'Investimos no crescimento espiritual de cada pessoa, formando novos líderes.'
                },
                {
                  icon: '🌍',
                  title: 'Missões',
                  description: 'Temos compromisso com a expansão do Reino de Deus em nossa cidade e no mundo.'
                }
              ].map((value, index) => (
                <div
                  key={index}
                  className="institutional-panel hover:shadow-md transition-shadow"
                >
                  <div className="institutional-symbol"><InterfaceIcon name={value.icon} /></div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    {value.title}
                  </h3>
                  <p className="text-gray-600 leading-relaxed">
                    {value.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Vision Section */}
      <section className="py-10 md:py-14 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Nossa Visão
              </h2>
              <div className="w-16 h-1 surface-strong mx-auto rounded-full"></div>
            </div>
            <div className="surface-strong rounded-2xl p-8 md:p-12 shadow-xl text-white">
              <p className="text-lg md:text-xl leading-relaxed text-center">
                {vision}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="py-10 md:py-14 surface-soft">
        <div className="container mx-auto px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Nossa História em Números
              </h2>
              <div className="w-16 h-1 surface-strong mx-auto rounded-full"></div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {statistics.map((stat, index) => (
                <div key={index} className="text-center group">
                  <div className="text-5xl mb-4 transform group-hover:scale-110 transition-transform">
                    <InterfaceIcon name={stat.icon} />
                  </div>
                  <div className="text-3xl md:text-4xl font-bold text-blue-600 mb-2">
                    {stat.value}
                  </div>
                  <div className="text-sm md:text-base text-gray-600 font-medium">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-10 md:py-14 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">
              Venha nos Conhecer!
            </h2>
            <p className="text-lg text-gray-600 mb-8 leading-relaxed">
              Você é bem-vindo(a) a participar de nossos cultos e atividades.
              Será uma alegria recebê-lo(a) em nossa comunidade!
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Link
                to="/events"
                className="bg-blue-600 text-white px-8 py-4 rounded-full font-semibold hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl inline-block"
              >
                Ver Próximos Eventos
              </Link>
              <Link
                to="/"
                className="bg-gray-100 text-gray-700 px-8 py-4 rounded-full font-semibold hover:bg-gray-200 transition-all inline-block"
              >
                Voltar ao Início
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AboutPage;
