import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ClientTab } from '../../types';
import { formatDateTimeFr, getStatusLabel } from '../../utils/format';
import { MetricTile, PageHeader, StatusText, ZeroDocNotice, btnClientPrimary } from '../ui/Primitives';

export const ClientDashboard: React.FC<{
  onNavigate: (tab: ClientTab) => void;
  onOpenDossier: (dossierId: string) => void;
}> = ({ onNavigate, onOpenDossier }) => {
  const { db, currentUser, currentClient, getAccessibleDossiers } = useApp();

  const myDossiers = useMemo(() => getAccessibleDossiers(), [getAccessibleDossiers]);

  const stats = useMemo(() => {
    if (!db || !currentUser || !currentUser.clientId) return null;
    const total = myDossiers.length;
    const enCours = myDossiers.filter((d) =>
      ['NOUVEAU', 'EN_VERIFICATION', 'EN_TRAITEMENT', 'EN_NEGOCIATION', 'PARTIELLEMENT_TRAITE'].includes(d.statut)
    ).length;
    const clotures = myDossiers.filter((d) => ['CLOTURE', 'TRAITE'].includes(d.statut)).length;
    const enAttente = myDossiers.filter((d) =>
      ['EN_ATTENTE', 'EN_ATTENTE_REGLEMENT', 'SUSPENDU'].includes(d.statut)
    ).length;

    const myMessagesPending = db.messages.filter(
      (m) => m.clientId === currentUser.clientId && m.statut === 'EN_ATTENTE'
    ).length;

    const myDossierIds = new Set(myDossiers.map((d) => d.id));
    // RG09: ONLY published steps!
    const recentUpdates = db.historique
      .filter((h) => myDossierIds.has(h.dossierId) && h.publieAuClient)
      .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime())
      .slice(0, 6);

    return { total, enCours, clotures, enAttente, myMessagesPending, recentUpdates };
  }, [db, currentUser, myDossiers]);

  if (!db || !stats) return null;

  const dossierMap = new Map(myDossiers.map((d) => [d.id, d]));

  return (
    <div className="space-y-7">
      <PageHeader
        title={`Bonjour, ${currentClient?.nomRaisonSociale ?? currentUser?.nomComplet}`}
        subtitle="Consultez en temps réel l’avancement et les étapes validées de vos dossiers."
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="inline-flex items-center justify-center rounded-lg border-[1.5px] border-[#5CC0E6] bg-[#E6F5FC] px-4 py-2 text-sm font-semibold text-[#0A4B63] whitespace-nowrap shrink-0 transition-colors hover:bg-[#D4EFFA] hover:border-[#149ED3] cursor-pointer"
            >
              Envoyer une demande
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className={btnClientPrimary}
            >
              Mes dossiers
            </button>
          </>
        }
      />

      {/* Personal dashboard metrics (§6.1) */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        <MetricTile label="Total de mes dossiers" value={stats.total} tone="teal" onClick={() => onNavigate('dossiers')} />
        <MetricTile label="En cours" value={stats.enCours} tone="accent" onClick={() => onNavigate('dossiers')} />
        <MetricTile label="En attente" value={stats.enAttente} tone="warning" onClick={() => onNavigate('dossiers')} />
        <MetricTile label="Clôturés / traités" value={stats.clotures} tone="success" onClick={() => onNavigate('dossiers')} />
        <MetricTile
          label="Demandes en attente"
          value={stats.myMessagesPending}
          tone={stats.myMessagesPending > 0 ? 'warning' : 'default'}
          onClick={() => onNavigate('messages')}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent published updates */}
        <section className="overflow-hidden rounded-xl border-[1.5px] border-[#9BD4EB] bg-white shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-5 py-4">
            <h2 className="text-base font-bold text-[#0A4B63]">Dernières mises à jour publiées</h2>
            <button
              type="button"
              onClick={() => onNavigate('historique')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#5CC0E6] bg-white px-2.5 py-1 text-xs font-bold text-[#007ACC] hover:bg-[#D4EFFA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tout voir <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {stats.recentUpdates.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[#64748B]">Aucune étape publiée pour le moment.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {stats.recentUpdates.map((u, idx) => {
                const dos = dossierMap.get(u.dossierId);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => dos && onOpenDossier(dos.id)}
                    className={`block w-full px-5 py-3.5 text-left transition-colors cursor-pointer ${
                      idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'
                    } hover:bg-[#E6F5FC]`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#007ACC]">
                        {dos?.reference ?? '—'}
                      </span>
                      <span className="font-mono font-medium text-[#475569] tabular-nums">
                        {formatDateTimeFr(u.dateHeure)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-[#0F172A]">
                      {getStatusLabel(u.nouveauStatut, db.statuts)}
                    </p>
                    {u.observationClient ? (
                      <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                        {u.observationClient}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Active dossiers quick access */}
        <section className="overflow-hidden rounded-xl border-[1.5px] border-[#9BD4EB] bg-white shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-5 py-4">
            <h2 className="text-base font-bold text-[#0A4B63]">Accès rapide aux dossiers</h2>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className="rounded-lg border border-[#5CC0E6] bg-white px-2.5 py-1 text-xs font-bold text-[#007ACC] hover:bg-[#D4EFFA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Liste complète
            </button>
          </div>
          {myDossiers.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[#64748B]">Aucun dossier n’est actuellement associé à votre compte.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {myDossiers.slice(0, 5).map((dos, idx) => (
                <button
                  key={dos.id}
                  type="button"
                  onClick={() => onOpenDossier(dos.id)}
                  className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors cursor-pointer ${
                    idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'
                  } hover:bg-[#E6F5FC]`}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-[#007ACC]">{dos.reference}</div>
                    <p className="truncate text-sm font-medium text-[#0F172A]">{dos.objet}</p>
                  </div>
                  <StatusText code={dos.statut} statuts={db.statuts} />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <ZeroDocNotice />
    </div>
  );
};
