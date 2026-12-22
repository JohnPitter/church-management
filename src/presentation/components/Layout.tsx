import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Building2, ChartNoAxesCombined, Church, LayoutDashboard, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { usePermissions } from '../hooks/usePermissions';
import { useReportAccess } from '../hooks/useReportAccess';
import { SystemModule, PermissionAction, PermissionManager } from '../../domain/entities/Permission';
import { getRouteIcon } from './common/routeIcons';
import { PublicLayout } from './PublicLayout';
import { NotificationBell } from './NotificationBell';
import { getRoleHomePath } from '../utils/roleHomePath';

type NavigationLink = [label: string, url: string, module: SystemModule, action?: PermissionAction];

const groups: { title: string; links: NavigationLink[] }[] = [
  { title: 'Comunidade', links: [
    ['Eventos', '/events', SystemModule.Events],
    ['Fórum', '/forum', SystemModule.Forum],
    ['Pedidos de Oração', '/prayer-requests', SystemModule.Dashboard],
    ['Liderança', '/leadership', SystemModule.Leadership]
  ] },
  { title: 'Conteúdo', links: [
    ['Blog', '/blog', SystemModule.Blog],
    ['Devocionais', '/devotionals', SystemModule.Devotionals],
    ['Transmissões', '/live', SystemModule.Transmissions],
    ['Projetos', '/projects', SystemModule.Projects],
    ['Avaliações do Desenvolvimento', '/avaliacoes-desenvolvimento', SystemModule.Pedagogy]
  ] },
  { title: 'Gestão', links: [
    ['Membros', '/admin/members', SystemModule.Members, PermissionAction.Update],
    ['Assistidos', '/admin/assistidos', SystemModule.Assistidos, PermissionAction.Update],
    ['Pedagogia', '/admin/pedagogia', SystemModule.Pedagogy, PermissionAction.Manage],
    ['ONG', '/admin/ong/volunteers', SystemModule.ONG],
    ['Financeiro', '/admin/financial', SystemModule.Finance, PermissionAction.Manage],
    ['Relatórios', '/admin/reports', SystemModule.Reports]
  ] },
  { title: 'Sistema', links: [
    ['Permissões', '/admin/permissions', SystemModule.Permissions, PermissionAction.Manage],
    ['Configurações', '/admin/settings', SystemModule.Settings, PermissionAction.Manage]
  ] }
];

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const { currentUser } = useAuth();
  return currentUser ? <WorkspaceLayout>{children}</WorkspaceLayout> : <PublicLayout>{children}</PublicLayout>;
};

function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, logout } = useAuth();
  const { settings } = useSettings();
  const { hasPermission } = usePermissions();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);

  useEffect(() => setExpanded(false), [pathname]);

  const [failedLogo, setFailedLogo] = useState<string>();
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const home = getRoleHomePath(currentUser?.role);
  const displayName = currentUser?.displayName || 'Usuário';
  const initials = displayName.split(/\s+/).map(name => name[0]).join('').slice(0, 2).toUpperCase();
  const logoutUser = () => logout().then(() => navigate('/')).catch(error => console.error('Erro ao sair:', error));

  return (
    <div className="workspace" onKeyDown={event => {
      if (event.key === 'Escape' && expanded) {
        setExpanded(false);
        menu.current?.focus();
      }
    }}>
      <header className="workspace-top">
        <button className="workspace-menu" ref={menu} type="button" aria-label="Abrir menu principal"
          aria-controls="workspace-nav" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
          <Menu size={22} aria-hidden="true" />
        </button>
        <Link to="/" className="workspace-brand">
          <span className="modern-icon workspace-mark">
            {settings?.logoURL && settings.logoURL !== failedLogo
              ? <img src={settings.logoURL} alt={settings.churchName || 'Logo da Igreja'} onError={() => setFailedLogo(settings.logoURL)} /> : <Church size={26} aria-hidden="true" />}
          </span>
          <span>{settings?.churchName || 'Batista do Cacote'}<small>{settings?.churchTagline || 'Conectados pela fé'}</small></span>
        </Link>
        <div className="workspace-account">
          <NotificationBell />
          <Link to="/profile" aria-label="Perfil" className="modern-icon">
            {currentUser?.photoURL && currentUser.photoURL !== failedPhoto
              ? <img src={currentUser.photoURL} alt={displayName} onError={() => setFailedPhoto(currentUser.photoURL || undefined)} />
              : <span aria-hidden="true" className="font-bold">{initials}</span>}
          </Link>
          <span className="workspace-name">{displayName}
            {hasPermission(SystemModule.Dashboard, PermissionAction.Manage) && <small className="block text-teal-800">Admin</small>}
          </span>
        </div>
      </header>
      <WorkspaceNavigation expanded={expanded} home={home} close={() => setExpanded(false)} logout={logoutUser} />
      <div className="workspace-body">
        <main>{children}</main>
        <footer className="py-4 text-center text-xs text-gray-500">
          <Link to="/privacidade" className="underline">Política de Privacidade</Link>
        </footer>
      </div>
    </div>
  );
}


function WorkspaceNavigation({ expanded, home, close, logout }: {
  expanded: boolean; home: string; close: () => void; logout: () => void;
}) {
  const { hasPermission } = usePermissions();
  const reports = useReportAccess();
  const HomeLinkIcon = getRouteIcon('/');
  const admin = PermissionManager.getAllModules().some(module => hasPermission(module, PermissionAction.Manage));
  return (
    <nav className="workspace-nav" id="workspace-nav" aria-label="Navegação principal" data-expanded={expanded}>
      {hasPermission(SystemModule.Dashboard, PermissionAction.View) &&
        <NavLink end to={home} onClick={close}><LayoutDashboard size={19} /> Painel</NavLink>}
      {!!reports.length && <NavLink to="/indicadores" onClick={close}><ChartNoAxesCombined size={19} /> Indicadores</NavLink>}
      {admin && <NavLink end to="/admin" onClick={close}><LayoutDashboard size={19} /> Painel Admin</NavLink>}
      {groups.map(({ title, links }) => {
        const allowed = links.filter(([, , module, action = PermissionAction.View]) => hasPermission(module, action));
        return allowed.length ? <div key={title}>
          <p>{title}</p>
          {allowed.map(([label, url]) => {
            const Icon = url === '/admin/ong/volunteers' ? Building2 : getRouteIcon(url);
            return <NavLink key={url} to={url} onClick={close}><Icon size={19} aria-hidden="true" />{label}</NavLink>;
          })}
        </div> : null;
      })}
      <NavLink to="/" end onClick={close}><HomeLinkIcon size={19} aria-hidden="true" /> Página inicial</NavLink>
      <button type="button" onClick={logout}><LogOut size={19} /> Sair</button>
    </nav>
  );
}
