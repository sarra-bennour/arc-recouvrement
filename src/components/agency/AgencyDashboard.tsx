import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AgencyTab } from '../../types';
import {
  daysBetween,
  formatDateFr,
  getStatusHexColor,
  hoursBetween,
  isOverdue,
} from '../../utils/format';
import { MetricTile, PageHeader, PriorityText, StatusText } from '../ui/Primitives';

export const AgencyDashboard: React.FC<{
  onNavigate: (tab: AgencyTab) => void;
  onOpenDossier: (dossierId: string) => void;
}> = ({ onNavigate, onOpenDossier }) => {
  const { db } = useApp();

  const metrics = useMemo(() => {
    if (!db) return null;
    const { clients, dossiers, relances, messages, statuts, settings } = db;
    const staleThreshold = settings.seuilSansMajJours || 7;

    const totalClients = clients.length;
    const totalDossiers = dossiers.length;
    const nouveaux = dossiers.filter((d) => d.statut === 'NOUVEAU').length;
    const enCours = dossiers.filter((d) =>
      ['EN_VERIFICATION', 'EN_TRAITEMENT', 'EN_NEGOCIATION', 'PARTIELLEMENT_TRAITE'].includes(d.statut)
    ).length;
    const enAttente = dossiers.filter((d) =>
      ['EN_ATTENTE', 'EN_ATTENTE_REGLEMENT'].includes(d.statut)
    ).length;
    const clotures = dossiers.filter((d) => d.statut === 'CLOTURE').length;
    const traites = dossiers.filter((d) => d.statut === 'TRAITE' || d.statut === 'CLOTURE').length;
    const rejetes = dossiers.filter((d) => d.statut === 'REJETE').length;
    const suspendus = dossiers.filter((d) => d.statut === 'SUSPENDU').length;

    const activeDossiers = dossiers.filter(
      (d) => !['CLOTURE', 'REJETE', 'TRAITE'].includes(d.statut)
    );
    const staleDossiers = activeDossiers
      .filter((d) => daysBetween(d.dateDerniereMaj) >= staleThreshold)
      .sort((a, b) => new Date(a.dateDerniereMaj).getTime() - new Date(b.dateDerniereMaj).getTime());

    const demandesNonTraitees = messages.filter((m) => m.statut === 'EN_ATTENTE').length;
    const relancesEnRetard = relances
      .filter((r) => r.statut === 'A_FAIRE' && isOverdue(r.datePrevue))
      .sort((a, b) => a.datePrevue.localeCompare(b.datePrevue));

    // Performance indicators (§7.2)
    const now = Date.now();
    const recus30j = dossiers.filter(
      (d) => now - new Date(d.dateReception).getTime() <= 30 * 24 * 60 * 60 * 1000
    ).length;
    const tauxCloture = totalDossiers > 0 ? Math.round((clotures / totalDossiers) * 100) : 0;

    const closedWithDate = dossiers.filter((d) => d.statut === 'CLOTURE' && d.dateCloture);
    const delaiMoyenTraitement =
      closedWithDate.length > 0
        ? Math.round(
            closedWithDate.reduce((sum, d) => sum + daysBetween(d.dateReception, d.dateCloture!), 0) /
              closedWithDate.length
          )
        : 0;

    const withFirstUpdate = dossiers.filter((d) => d.datePremiereMaj);
    const delaiMoyenPremiereMaj =
      withFirstUpdate.length > 0
        ? Math.round(
            withFirstUpdate.reduce(
              (sum, d) => sum + daysBetween(d.dateReception, d.datePremiereMaj!),
              0
            ) / withFirstUpdate.length
          )
        : 0;

    const answeredMessages = messages.filter((m) => m.dateDerniereReponse);
    const delaiMoyenReponseHeures =
      answeredMessages.length > 0
        ? Math.round(
            (answeredMessages.reduce(
              (sum, m) => sum + hoursBetween(m.dateCreation, m.dateDerniereReponse!),
              0
            ) /
              answeredMessages.length) *
              10
          ) / 10
        : 0;

    // Chart data: distribution across statuses
    const statusChart = statuts
      .map((s) => ({
        code: s.code,
        name: s.label,
        count: dossiers.filter((d) => d.statut === s.code).length,
      }))
      .filter((item) => item.count > 0);

    // Chart data: received vs updated in last 4 months
    const months: Array<{ label: string; recus: number; traites: number }> = [];
    for (let i = 3; i >= 0; i--) {
      const ref = new Date();
      ref.setDate(1);
      ref.setMonth(ref.getMonth() - i);
      const y = ref.getFullYear();
      const m = ref.getMonth();
      const label = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(ref);
      const recus = dossiers.filter((d) => {
        const dt = new Date(d.dateReception);
        return dt.getFullYear() === y && dt.getMonth() === m;
      }).length;
      const tr = dossiers.filter((d) => {
        if (!['TRAITE', 'CLOTURE'].includes(d.statut)) return false;
        const dt = new Date(d.dateDerniereMaj);
        return dt.getFullYear() === y && dt.getMonth() === m;
      }).length;
      months.push({ label: label.charAt(0).toUpperCase() + label.slice(1), recus, traites: tr });
    }

    return {
      totalClients,
      totalDossiers,
      nouveaux,
      enCours,
      enAttente,
      clotures,
      traites,
      rejetes,
      suspendus,
      staleDossiers,
      staleThreshold,
      demandesNonTraitees,
      relancesEnRetard,
      recus30j,
      tauxCloture,
      delaiMoyenTraitement,
      delaiMoyenPremiereMaj,
      volumeDemandes: messages.length,
      delaiMoyenReponseHeures,
      statusChart,
      months,
    };
  }, [db]);

  if (!db || !metrics) return null;

  const clientMap = new Map(db.clients.map((c) => [c.id, c]));
  const dossierMap = new Map(db.dossiers.map((d) => [d.id, d]));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Tableau de bord général"
        subtitle={`Synthèse opérationnelle de ${db.settings.nomAgence} — données structurées uniquement.`}
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className="rounded-lg border-[1.5px] border-[#8AA6C4] bg-[#EBF3FA] px-4 py-2 text-sm font-semibold text-[#003366] whitespace-nowrap shrink-0 hover:bg-[#D6E6F5]"
            >
              Voir les dossiers
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reporting')}
              className="rounded-lg border border-[#004488] bg-[#003366] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs hover:bg-[#004488]"
            >
              Générer un rapport
            </button>
          </>
        }
      />

      {/* General KPIs (§7.1) */}
      <section aria-label="Indicateurs généraux">
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          <MetricTile label="Total clients" value={metrics.totalClients} tone="teal" onClick={() => onNavigate('clients')} />
          <MetricTile label="Total dossiers" value={metrics.totalDossiers} tone="accent" onClick={() => onNavigate('dossiers')} />
          <MetricTile label="Nouveaux" value={metrics.nouveaux} tone="indigo" onClick={() => onNavigate('dossiers')} />
          <MetricTile label="En cours" value={metrics.enCours} tone="accent" onClick={() => onNavigate('dossiers')} />
          <MetricTile label="En attente" value={metrics.enAttente} tone="warning" onClick={() => onNavigate('dossiers')} />
          <MetricTile label="Clôturés" value={metrics.clotures} tone="success" onClick={() => onNavigate('dossiers')} />
          <MetricTile label="Rejetés" value={metrics.rejetes} tone="danger" onClick={() => onNavigate('dossiers')} />
          <MetricTile label="Suspendus" value={metrics.suspendus} tone="danger" onClick={() => onNavigate('dossiers')} />
          <MetricTile
            label={`Sans MAJ ≥ ${metrics.staleThreshold} j`}
            value={metrics.staleDossiers.length}
            tone={metrics.staleDossiers.length > 0 ? 'warning' : 'default'}
            onClick={() => onNavigate('dossiers')}
          />
          <MetricTile
            label="Demandes non traitées"
            value={metrics.demandesNonTraitees}
            tone={metrics.demandesNonTraitees > 0 ? 'danger' : 'success'}
            onClick={() => onNavigate('messages')}
          />
        </div>
      </section>

      {/* Performance indicators strip (§7.2) */}
      <section className="overflow-hidden rounded-xl border-[1.5px] border-[#8AA6C4] bg-white shadow-xs">
        <div className="border-b border-[#B6CCE0] bg-[#EBF3FA] px-5 py-3">
          <h2 className="text-base font-bold text-[#003366]">Indicateurs de performance</h2>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#475569]">Reçus (30 jours)</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">{metrics.recus30j}</p>
          </div>
          <div className="rounded-lg bg-[#ECFDF5] p-3 border border-[#A7F3D0]">
            <p className="text-xs font-semibold text-[#065F46]">Traités / Clôturés</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#047857]">{metrics.traites}</p>
          </div>
          <div className="rounded-lg bg-[#EBF3FA] p-3 border border-[#B6CCE0]">
            <p className="text-xs font-semibold text-[#004488]">Taux de clôture</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#003366]">{metrics.tauxCloture} %</p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#475569]">Délai moyen traitement</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">{metrics.delaiMoyenTraitement} j</p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#475569]">Délai 1re mise à jour</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">{metrics.delaiMoyenPremiereMaj} j</p>
          </div>
          <div className="rounded-lg bg-[#E5F5FB] p-3 border border-[#9BD4EB]">
            <p className="text-xs font-semibold text-[#0A4B63]">Réponse moyenne client</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#007ACC]">
              {metrics.delaiMoyenReponseHeures} h
            </p>
            <p className="text-[11px] font-medium text-[#007ACC] tabular-nums">{metrics.volumeDemandes} demande(s)</p>
          </div>
        </div>
      </section>

      {/* Charts row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Répartition par statut</h2>
            <span className="text-xs text-[#64748B] tabular-nums">{metrics.totalDossiers} dossier(s)</span>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.statusChart} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={158}
                  tick={{ fill: '#334155', fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Dossiers" radius={[0, 4, 4, 0]} barSize={18}>
                  {metrics.statusChart.map((entry) => (
                    <Cell key={entry.code} fill={getStatusHexColor(entry.code)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Flux mensuel</h2>
            <span className="text-xs text-[#64748B]">Reçus vs traités (4 mois)</span>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.months} margin={{ top: 4, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fill: '#334155', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="recus" name="Reçus" fill="#003366" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="traites" name="Traités / clôturés" fill="#16A34A" radius={[4, 4, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Actionable operational lists */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Relances en retard */}
        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#FCA5A5] bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-[#FECACA] bg-[#FEF2F2] px-5 py-3.5">
            <div>
              <h2 className="text-base font-bold text-[#991B1B]">Relances en retard</h2>
              <p className="text-xs font-medium text-[#B91C1C] tabular-nums">
                {metrics.relancesEnRetard.length} action(s) dépassant l’échéance prévue
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('relances')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              Gérer <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {metrics.relancesEnRetard.length === 0 ? (
            <p className="px-5 py-8 text-sm font-medium text-[#047857]">Aucune relance en retard.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {metrics.relancesEnRetard.slice(0, 5).map((rel) => {
                const dos = dossierMap.get(rel.dossierId);
                return (
                  <div key={rel.id} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#FEF2F2]/50">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => dos && onOpenDossier(dos.id)}
                        className="font-mono text-xs font-bold text-[#003366] hover:underline"
                      >
                        {dos?.reference ?? rel.dossierId}
                      </button>
                      <p className="truncate text-sm font-medium text-[#0F172A]">{rel.objet}</p>
                      <p className="text-xs text-[#475569]">{rel.typeAction}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-mono text-xs font-bold text-[#B91C1C] tabular-nums">
                        {formatDateFr(rel.datePrevue)}
                      </span>
                      <p className="text-[11px] font-semibold text-[#DC2626] tabular-nums">
                        +{daysBetween(rel.datePrevue)} j de retard
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dossiers sans mise à jour récente */}
        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#FCD34D] bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-[#FDE68A] bg-[#FFFBEB] px-5 py-3.5">
            <div>
              <h2 className="text-base font-bold text-[#92400E]">Dossiers sans mise à jour récente</h2>
              <p className="text-xs font-medium text-[#B45309] tabular-nums">
                Inactifs depuis {metrics.staleThreshold} jour(s) ou plus
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B45309] whitespace-nowrap shrink-0"
            >
              Ouvrir <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {metrics.staleDossiers.length === 0 ? (
            <p className="px-5 py-8 text-sm font-medium text-[#047857]">Tous les dossiers actifs ont été actualisés récemment.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {metrics.staleDossiers.slice(0, 5).map((dos) => {
                const client = clientMap.get(dos.clientId);
                return (
                  <button
                    key={dos.id}
                    type="button"
                    onClick={() => onOpenDossier(dos.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[#FFFBEB]/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#475569]">
                        <span className="font-mono font-bold text-[#003366]">{dos.reference}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-medium">{client?.nomRaisonSociale ?? '—'}</span>
                      </div>
                      <p className="truncate text-sm font-medium text-[#0F172A]">{dos.objet}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <StatusText code={dos.statut} statuts={db.statuts} />
                        <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                        <PriorityText priority={dos.priorite} />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-mono text-xs font-bold text-[#B45309] tabular-nums">
                        {daysBetween(dos.dateDerniereMaj)} j
                      </span>
                      <p className="text-[11px] text-[#475569] tabular-nums">
                        {formatDateFr(dos.dateDerniereMaj)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
