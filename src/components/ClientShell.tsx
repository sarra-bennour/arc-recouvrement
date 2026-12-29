import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ExternalLink,
  FolderKanban,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  UserCircle,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ClientTab } from '../types';
import { ArcLogo } from './ui/ArcLogo';
import { ClientDashboard } from './client/ClientDashboard';
import { ClientDossiersView } from './client/ClientDossiersView';
import { ClientHistoriqueView } from './client/ClientHistoriqueView';
import { ClientNotificationsView } from './client/ClientNotificationsView';
import { ClientMessagesView } from './client/ClientMessagesView';
import { ClientProfilView } from './client/ClientProfilView';

const CLIENT_NAV: Array<{ id: ClientTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'dossiers', label: 'Mes dossiers', icon: FolderKanban },
  { id: 'historique', label: 'Étapes publiées', icon: History },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'messages', label: 'Communication', icon: MessageSquare },
  { id: 'profil', label: 'Profil & mot de passe', icon: UserCircle },
];

export const ClientShell: React.FC = () => {
  const {
    db,
    currentUser,
    currentClient,
    logout,
    sessionWarningSeconds,
    extendSession,
    getAccessibleDossierById,
    logAccessDenied,
    notify,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ClientTab>('dashboard');
  const [selectedDossierId, setSelectedDossierId] = useState<string | null>(null);
  const [msgDossierId, setMsgDossierId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // URL parameter isolation guard (§9.3)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('dossier');
    if (!requested) return;
    const accessible = getAccessibleDossierById(requested);
    if (accessible) {
      setSelectedDossierId(accessible.id);
      setActiveTab('dossiers');
    } else {
      logAccessDenied(requested, 'Tentative d’accès non autorisée via modification manuelle de l’URL.');
      notify('Accès refusé : cette référence de dossier ne vous appartient pas.', 'error');
    }
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', cleanUrl);
  }, [getAccessibleDossierById, logAccessDenied, notify]);

  const unreadNotifs = useMemo(() => {
    if (!db || !currentUser) return 0;
    return db.notifications.filter((n) => n.destinataireUserId === currentUser.id && !n.lue).length;
  }, [db, currentUser]);

  const navigate = (tab: ClientTab) => {
    setActiveTab(tab);
    if (tab !== 'dossiers') setSelectedDossierId(null);
    setMobileMenuOpen(false);
  };

  const openDossier = (dossierId: string) => {
    const accessible = getAccessibleDossierById(dossierId);
    if (!accessible) {
      logAccessDenied(dossierId, 'Tentative d’ouverture d’un dossier hors périmètre client.');
      notify('Accès refusé à cette référence.', 'error');
      return;
    }
    setSelectedDossierId(accessible.id);
    setActiveTab('dossiers');
    setMobileMenuOpen(false);
  };

  const askAboutDossier = (dossierId: string) => {
    setMsgDossierId(dossierId);
    setActiveTab('messages');
    setMobileMenuOpen(false);
  };

  const currentLabel = CLIENT_NAV.find((n) => n.id === activeTab)?.label ?? 'Tableau de bord';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0A4B63] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/15 bg-[#073648] px-4">
        <ArcLogo size="sm" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fermer le menu"
          className="rounded-lg p-1.5 text-[#BAE6FD] hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigation portail client">
        {CLIENT_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const count = item.id === 'notifications' ? unreadNotifs : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#149ED3] text-white shadow-sm ring-1 ring-[#7DD3FC]/40'
                  : 'text-[#E0F2FE] hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count > 0 ? (
                <span className="rounded-md bg-[#F59E0B] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#141C24]">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/15 bg-[#073648] p-4">
        <div className="mb-3 min-w-0">
          <div className="truncate text-sm font-semibold text-white">
            {currentClient?.nomRaisonSociale ?? currentUser?.nomComplet}
          </div>
          <div className="truncate font-mono text-[11px] font-medium text-[#7DD3FC]">
            {currentClient?.reference ?? 'Portail client'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#7DD3FC]/40 bg-[#0E6484] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#149ED3]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Déconnexion</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EEF5F9] flex">
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen shadow-md">
        {sidebarContent}
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#001F3F]/60" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 h-full w-64 max-w-[80vw] shadow-xl">{sidebarContent}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30">
          <div className="arc-accent-bar w-full" aria-hidden="true" />
          <header className="flex h-16 items-center justify-between gap-4 border-b-2 border-[#9BD4EB] bg-white px-4 shadow-2xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Ouvrir le menu"
                className="rounded-lg border border-[#9BD4EB] bg-[#ECF7FC] p-2 text-[#0A4B63] hover:bg-[#D7EFF9] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0 truncate">
                <span className="hidden font-semibold text-[#007ACC] sm:inline">Portail client</span>
                <span className="hidden text-[#94A3B8] sm:inline" aria-hidden="true">/</span>
                <span className="font-bold text-[#0A4B63] truncate">{currentLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="https://arc-recouvrement.tn/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1 rounded-lg border border-[#C5D3E0] bg-[#F6F9FC] px-2.5 py-1.5 text-xs font-medium text-[#0A4B63] hover:border-[#149ED3] hover:bg-[#ECF7FC] md:inline-flex whitespace-nowrap"
              >
                <span>Site officiel</span>
                <ExternalLink className="h-3 w-3 text-[#149ED3]" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => navigate('notifications')}
                aria-label="Notifications"
                className="relative flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#9BD4EB] bg-[#ECF7FC] px-3 py-1.5 text-xs font-semibold text-[#0A4B63] hover:bg-[#D7EFF9]"
              >
                <Bell className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Notifications</span>
                {unreadNotifs > 0 ? (
                  <span className="rounded bg-[#F59E0B] px-1 font-mono text-[11px] font-bold text-[#141C24] tabular-nums">
                    {unreadNotifs}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => navigate('messages')}
                className="rounded-lg border border-[#0A4B63] bg-[#007ACC] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs hover:bg-[#005599]"
              >
                Contacter l’agence
              </button>
            </div>
          </header>
        </div>

        {sessionWarningSeconds !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-3 text-xs font-semibold text-[#78350F] sm:px-6 lg:px-8">
            <span className="tabular-nums">
              Déconnexion automatique pour inactivité dans <strong>{sessionWarningSeconds} s</strong>.
            </span>
            <button
              type="button"
              onClick={extendSession}
              className="rounded-md bg-[#D97706] px-3.5 py-1.5 font-semibold text-white hover:bg-[#B45309]"
            >
              Rester connecté
            </button>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeTab === 'dashboard' && (
            <ClientDashboard onNavigate={navigate} onOpenDossier={openDossier} />
          )}
          {activeTab === 'dossiers' && (
            <ClientDossiersView
              selectedDossierId={selectedDossierId}
              onSelectDossier={setSelectedDossierId}
              onAskAboutDossier={askAboutDossier}
            />
          )}
          {activeTab === 'historique' && <ClientHistoriqueView onOpenDossier={openDossier} />}
          {activeTab === 'notifications' && <ClientNotificationsView onOpenDossier={openDossier} />}
          {activeTab === 'messages' && (
            <ClientMessagesView
              initialDossierId={msgDossierId}
              onClearInitialDossier={() => setMsgDossierId(null)}
            />
          )}
          {activeTab === 'profil' && <ClientProfilView />}
        </main>
      </div>
    </div>
  );
};
