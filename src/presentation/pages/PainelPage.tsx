import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { LoadingState } from '../components/common/LoadingState';
// Presentation Page - Painel (Dashboard)
// Main dashboard for authenticated users

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { ArrowUpRight, UserRound } from 'lucide-react';
import { getRouteIcon } from '../components/common/routeIcons';
import { FirebaseProjectRepository } from '@modules/content-management/projects/infrastructure/repositories/FirebaseProjectRepository';
import { FirebaseBlogRepository } from '@modules/content-management/blog/infrastructure/repositories/FirebaseBlogRepository';
import { FirebaseEventRepository } from '@modules/church-management/events/infrastructure/repositories/FirebaseEventRepository';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { VerseOfTheDay } from '../components/VerseOfTheDay';
import { EventsCalendar } from '@modules/church-management/events/presentation/components/EventsCalendar';
import { useScopedDashboardActions } from '../hooks/useScopedDashboardActions';
import PageShell from '../components/common/PageShell';

interface RecentActivity {
  id: string;
  title: string;
  time: string;
  type: 'event' | 'blog' | 'project';
}

export const PainelPage: React.FC = () => {
  const { currentUser } = useAuth();
  const scopedActions = Object.values(useScopedDashboardActions()).filter(action => action.show);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);

  const projectRepository = useMemo(() => new FirebaseProjectRepository(), []);
  const blogRepository = useMemo(() => new FirebaseBlogRepository(), []);
  const eventRepository = useMemo(() => new FirebaseEventRepository(), []);

  // Build features array dynamically based on user role
  const baseFeatures = [
    {
      title: 'Eventos',
      description: 'Próximos eventos e atividades',
      href: '/events'
    },
    {
      title: 'Blog',
      description: 'Mensagens e reflexões',
      href: '/blog'
    },
    {
      title: 'Projetos',
      description: 'Projetos da comunidade',
      href: '/projects'
    },
    {
      title: 'Transmissões',
      description: 'Cultos ao vivo',
      href: '/live'
    },
    {
      title: 'Devocionais',
      description: 'Reflexões e estudos diários',
      href: '/devotionals'
    },
    {
      title: 'Fórum',
      description: 'Discussões da comunidade',
      href: '/forum'
    },
    {
      title: 'Pedidos de Oração',
      description: 'Ore pelos pedidos dos últimos 7 dias',
      href: '/prayer-requests'
    }
  ];

  // Add professional panel only if user has professional role
  const features = useMemo(() => {
    if (currentUser?.role === 'professional') {
      return [
        ...baseFeatures,
        {
          title: 'Profissionais',
          description: 'Painel de atendimento especializado',
          href: '/professional'
        }
      ];
    }
    if (currentUser?.role === 'educator') {
      return [
        ...baseFeatures,
        {
          title: 'Coordenação Pedagógica',
          description: 'Diretrizes, registros e orientações',
          href: '/educator'
        }
      ];
    }
    return baseFeatures;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.role]);

  // Load dashboard data from Firebase
  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);

        // Load activities data in parallel
        const [projects, events, blogPosts] = await Promise.all([
          projectRepository.findAll().catch(() => []),
          eventRepository.findAll().catch(() => []),
          blogRepository.findPublished().catch(() => [])
        ]);

        // Create recent activities from latest items
        const activities: RecentActivity[] = [];

        // Add latest events
        events
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 2)
          .forEach(event => {
            activities.push({
              id: event.id,
              title: `Novo evento criado: ${event.title}`,
              time: format(new Date(event.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }),
              type: 'event'
            });
          });

        // Add latest blog posts
        blogPosts
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 2)
          .forEach(post => {
            activities.push({
              id: post.id,
              title: `Nova postagem no blog: ${post.title}`,
              time: format(new Date(post.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }),
              type: 'blog'
            });
          });

        // Add latest projects
        projects
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 1)
          .forEach(project => {
            activities.push({
              id: project.id,
              title: `Projeto "${project.name}" atualizado`,
              time: format(new Date(project.updatedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }),
              type: 'project'
            });
          });

        // Sort activities by most recent and take top 5
        setRecentActivities(
          activities
            .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
            .slice(0, 5)
        );

      } catch (error) {
        console.error('Error loading dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [projectRepository, blogRepository, eventRepository]);

  return (
    <PageShell
      title="Painel Principal"
      subtitle={`Bem-vindo, ${currentUser?.displayName || 'Usuário'}!`}
      actions={
        <Link
          to="/profile"
          className="record-button"
        >
          <UserRound size={17} aria-hidden="true" /> Meu Perfil
        </Link>
      }
    >
        {/* Verse of the Day */}
        <VerseOfTheDay />

        {/* Quick Actions */}
        <h2 className="text-lg font-medium text-gray-900 mb-4">
          Acesso Rápido
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[...scopedActions, ...features].map(feature => {
            const Icon = getRouteIcon(feature.href);
            return (
              <Link key={feature.href} to={feature.href} className="dashboard-card">
                <span className="modern-icon"><Icon size={23} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm">{feature.title}</h3>
                  <p className="mt-1 text-sm text-gray-600">{feature.description}</p>
                </div>
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            );
          })}
        </div>

        {/* Events and Birthdays Calendar */}
        <div className="mt-8">
          <EventsCalendar />
        </div>

        {/* Recent Activity */}
        <div className="mt-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Atividades Recentes
          </h2>
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            {loading ? (
              <div className="px-6 py-8 text-center">
                <LoadingState label="Carregando atividades..." />
              </div>
            ) : recentActivities.length > 0 ? (
              <ul className="divide-y divide-gray-200">
                {recentActivities.map((activity) => (
                  <li key={activity.id} className="px-6 py-4">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 mr-4">
                        {activity.type === 'event' && (
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 text-sm"><InterfaceIcon name="calendarDays" /></span>
                          </div>
                        )}
                        {activity.type === 'blog' && (
                          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <span className="text-green-600 text-sm"><InterfaceIcon name="bookOpen" /></span>
                          </div>
                        )}
                        {activity.type === 'project' && (
                          <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                            <span className="text-purple-600 text-sm"><InterfaceIcon name="handshake" /></span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">
                          {activity.title}
                        </p>
                        <p className="text-sm text-gray-500">
                          {activity.time}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-6 py-8 text-center">
                <p className="text-sm text-gray-500">Nenhuma atividade recente encontrada.</p>
                <p className="text-xs text-gray-400 mt-1">
                  As atividades aparecerão aqui quando eventos, posts ou projetos forem criados.
                </p>
              </div>
            )}
          </div>
        </div>
    </PageShell>
  );
};
