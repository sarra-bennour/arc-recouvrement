import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  ExternalLink,
  FolderKanban,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AgencyTab } from '../types';
import { ArcLogo } from './ui/ArcLogo';
import { isOverdue } from '../utils/format';
import { AgencyDashboard } from './agency/AgencyDashboard';
import { ClientsView } from './agency/ClientsView';
import { DossiersView } from './agency/DossiersView';
import { HistoriqueGlobalView } from './agency/HistoriqueGlobalView';
import { OperationsView } from './agency/OperationsView';
import { RelancesView } from './agency/RelancesView';
import { MessagesAgencyView } from './agency/MessagesAgencyView';
import { ComptesAuditView } from './agency/ComptesAuditView';
import { ReportingView } from './agency/ReportingView';
import { ParametresView } from './agency/ParametresView';

const NAV_ITEMS: Array<{ id: AgencyTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'dossiers', label: 'Dossiers', icon: FolderKanban },
  { id: 'historique', label: 'Historique', icon: History },
  { id: 'operations', label: 'Suivi & interventions', icon: ClipboardList },
  { id: 'relances', label: 'Relances', icon: CalendarClock },
  { id: 'messages', label: 'Demandes clients', icon: MessageSquare },
  { id: 'comptes', label: 'Comptes & audit', icon: Shield },
  { id: 'reporting', label: 'Reporting & stats', icon: BarChart3 },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
];

export const AgencyShell: React.FC = () => {
  const { db, currentUser, logout, sessionWarningSeconds, extendSession } = useApp();
  const [activeTab, setActiveTab] = useState<AgencyTab>('dashboard');
  const [selectedDossierId, setSelectedDossierId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const badges = useMemo(() => {
    if (!db) return { messages: 0, relances: 0 };
    return {
      messages: db.messages.filter((m) => m.statut === 'EN_ATTENTE').length,
      relances: db.relances.filter((r) => r.statut === 'A_FAIRE' && isOverdue(r.datePrevue)).length,
    };
  }, [db]);

  const navigate = (tab: AgencyTab) => {
    setActiveTab(tab);
    if (tab !== 'dossiers') setSelectedDossierId(null);
    setMobileMenuOpen(false);
  };

  const openDossier = (dossierId: string) => {
    setSelectedDossierId(dossierId);
    setActiveTab('dossiers');
    setMobileMenuOpen(false);
  };

  const currentLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Tableau de bord';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#003366] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/15 bg-[#002852] px-4">
        <ArcLogo size="sm" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fermer le menu"
          className="rounded-lg p-1.5 text-[#CCE6FF] hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigation agence">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const count =
            item.id === 'messages' ? badges.messages : item.id === 'relances' ? badges.relances : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#007ACC] text-white shadow-sm ring-1 ring-[#00AAFF]/40'
                  : 'text-[#DCEBF7] hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count > 0 ? (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                    item.id === 'relances'
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#F59E0B] text-[#141C24]'
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/15 bg-[#002244] p-4">
        <div className="mb-3 min-w-0">
          <div className="truncate text-sm font-semibold text-white">{currentUser?.nomComplet}</div>
          <div className="truncate text-xs font-medium text-[#7DD3FC]">Chef d’agence</div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#00AAFF]/40 bg-[#004488] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#007ACC]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Déconnexion</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F2F5F9] flex">
      {/* Barre latérale bureau */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen shadow-md">
        {sidebarContent}
      </aside>

      {/* Tiroir mobile */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#001F3F]/60" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 h-full w-64 max-w-[80vw] shadow-xl">{sidebarContent}</aside>
        </div>
      ) : null}

      {/* Zone principale */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30">
          <div className="arc-accent-bar w-full" aria-hidden="true" />
          <header className="flex h-16 items-center justify-between gap-4 border-b-2 border-[#B6CCE0] bg-white px-4 shadow-2xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Ouvrir le menu"
                className="rounded-lg border border-[#C5D3E0] bg-[#F6F9FC] p-2 text-[#003366] hover:bg-[#EBF3FA] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0 truncate">
                <span className="hidden font-semibold text-[#007ACC] sm:inline">Espace agence</span>
                <span className="hidden text-[#94A3B8] sm:inline" aria-hidden="true">/</span>
                <span className="font-bold text-[#003366] truncate">{currentLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <a
                href="https://arc-recouvrement.tn/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-lg border border-[#C5D3E0] bg-[#F6F9FC] px-3 py-1.5 text-xs font-medium text-[#003366] hover:border-[#007ACC] hover:bg-[#EBF6FC] md:inline-flex whitespace-nowrap"
              >
                <span>arc-recouvrement.tn</span>
                <ExternalLink className="h-3 w-3 text-[#007ACC]" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => navigate('dossiers')}
                className="rounded-lg border border-[#00264D] bg-[#003366] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs hover:bg-[#004A8F]"
              >
                Dossiers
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
              Prolonger la session
            </button>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeTab === 'dashboard' && (
            <AgencyDashboard onNavigate={navigate} onOpenDossier={openDossier} />
          )}
          {activeTab === 'clients' && <ClientsView onOpenDossier={openDossier} />}
          {activeTab === 'dossiers' && (
            <DossiersView
              selectedDossierId={selectedDossierId}
              onSelectDossier={setSelectedDossierId}
            />
          )}
          {activeTab === 'historique' && <HistoriqueGlobalView onOpenDossier={openDossier} />}
          {activeTab === 'operations' && <OperationsView onOpenDossier={openDossier} />}
          {activeTab === 'relances' && <RelancesView onOpenDossier={openDossier} />}
          {activeTab === 'messages' && <MessagesAgencyView onOpenDossier={openDossier} />}
          {activeTab === 'comptes' && <ComptesAuditView />}
          {activeTab === 'reporting' && <ReportingView />}
          {activeTab === 'parametres' && <ParametresView />}
        </main>
      </div>
    </div>
  );
};
