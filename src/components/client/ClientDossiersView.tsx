import React, { useMemo, useState } from 'react';
import { ArrowLeft, MessageSquare, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { DossierStatusCode } from '../../types';
import { formatDateFr, formatDateTimeFr, getStatusLabel } from '../../utils/format';
import { EmptyState, PageHeader, StatusText, ZeroDocNotice, btnPrimary, btnSecondary, inputClass } from '../ui/Primitives';

export const ClientDossiersView: React.FC<{
  selectedDossierId: string | null;
  onSelectDossier: (id: string | null) => void;
  onAskAboutDossier: (dossierId: string) => void;
}> = ({ selectedDossierId, onSelectDossier, onAskAboutDossier }) => {
  const { db, getAccessibleDossiers, getAccessibleDossierById } = useApp();
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<'ALL' | DossierStatusCode>('ALL');

  const myDossiers = useMemo(() => getAccessibleDossiers(), [getAccessibleDossiers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myDossiers
      .filter((d) => {
        if (statutFilter !== 'ALL' && d.statut !== statutFilter) return false;
        if (!q) return true;
        return (
          d.reference.toLowerCase().includes(q) ||
          d.objet.toLowerCase().includes(q) ||
          d.nature.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.dateDerniereMaj).getTime() - new Date(a.dateDerniereMaj).getTime());
  }, [myDossiers, search, statutFilter]);

  if (!db) return null;

  if (selectedDossierId) {
    // Strict client isolation guard (RG10 & §9.3)
    const dossier = getAccessibleDossierById(selectedDossierId);
    if (!dossier) {
      return (
        <div className="space-y-4">
          <button type="button" onClick={() => onSelectDossier(null)} className={btnSecondary}>
            <ArrowLeft className="h-4 w-4" /> Retour à mes dossiers
          </button>
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#B91C1C]">
            Accès refusé : cette référence n’est pas associée à votre compte client.
          </div>
        </div>
      );
    }

    // RG08 & RG09: ONLY published steps, NEVER internal notes or suspension internal reasons
    const publishedHistory = db.historique
      .filter((h) => h.dossierId === dossier.id && h.publieAuClient)
      .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime());

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => onSelectDossier(null)}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour à mes dossiers</span>
            </button>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-mono text-2xl font-semibold tracking-tight text-[#0F172A]">
                {dossier.reference}
              </h1>
              <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
              <StatusText code={dossier.statut} statuts={db.statuts} />
            </div>
            <p className="mt-1 text-base text-[#334155]">{dossier.objet}</p>
          </div>
          <button
            type="button"
            onClick={() => onAskAboutDossier(dossier.id)}
            className={btnPrimary}
          >
            <MessageSquare className="h-4 w-4" />
            <span>Envoyer une demande</span>
          </button>
        </div>

        {/* Strictly authorized fields per §6.2 with distinct read-only display boxes */}
        <div className="rounded-xl border-[1.5px] border-[#9BD4EB] bg-white p-5 shadow-xs">
          <dl className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="display-field">
              <dt className="text-[11px] font-semibold text-[#475569]">Référence du dossier</dt>
              <dd className="mt-1 font-mono text-sm font-bold text-[#007ACC]">{dossier.reference}</dd>
            </div>
            <div className="display-field">
              <dt className="text-[11px] font-semibold text-[#475569]">Nature du dossier</dt>
              <dd className="mt-1 font-semibold text-[#0F172A]">{dossier.nature}</dd>
            </div>
            <div className="display-field">
              <dt className="text-[11px] font-semibold text-[#475569]">Date de réception</dt>
              <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                {formatDateFr(dossier.dateReception)}
              </dd>
            </div>
            <div className="display-field">
              <dt className="text-[11px] font-semibold text-[#475569]">Dernière mise à jour</dt>
              <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#007ACC]">
                {formatDateTimeFr(dossier.dateDerniereMaj)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 rounded-xl border-[1.5px] border-[#5CC0E6] bg-[#E6F5FC] p-4">
            <h2 className="text-xs font-bold text-[#0A4B63]">Observation publiée par l’agence</h2>
            <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#0A4B63]">
              {dossier.observationCommunicable || 'Aucune observation complémentaire publiée pour le moment.'}
            </p>
          </div>
        </div>

        {/* Published history only (RG09) */}
        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <div className="border-b border-[#9BD4EB] bg-[#E6F5FC] px-5 py-3.5">
            <h2 className="text-base font-bold text-[#0A4B63]">Historique communicable</h2>
            <p className="text-xs font-medium text-[#007ACC]">
              Étapes de traitement validées et publiées par l’agence.
            </p>
          </div>
          {publishedHistory.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[#475569]">Aucune étape publiée à ce jour.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {publishedHistory.map((h) => (
                <div key={h.id} className="px-5 py-4 even:bg-[#F8FAFC]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0F172A]">
                      {getStatusLabel(h.nouveauStatut, db.statuts)}
                    </span>
                    <span className="font-mono font-medium text-[#475569] tabular-nums">
                      {formatDateTimeFr(h.dateHeure)}
                    </span>
                  </div>
                  {h.observationClient ? (
                    <p className="mt-1.5 text-sm leading-relaxed text-[#1E293B]">
                      {h.observationClient}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        <ZeroDocNotice />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mes dossiers"
        subtitle="Consultation exclusive des dossiers rattachés à votre compte client."
      />

      <div className="flex flex-col gap-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white p-4 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#007ACC]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par référence, objet ou nature…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={statutFilter}
          onChange={(e) => setStatutFilter(e.target.value as 'ALL' | DossierStatusCode)}
          className={`${inputClass} sm:w-56`}
          aria-label="Filtrer par statut"
        >
          <option value="ALL">Tous les statuts</option>
          {db.statuts.map((s) => (
            <option key={s.code} value={s.code}>{s.label}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucun dossier trouvé"
          description="Aucun de vos dossiers ne correspond aux critères de recherche sélectionnés."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-client text-xs font-bold">
                <th className="px-4 py-3.5">Référence</th>
                <th className="px-4 py-3.5">Objet du dossier</th>
                <th className="px-4 py-3.5">Nature</th>
                <th className="px-4 py-3.5">Réception</th>
                <th className="px-4 py-3.5">Statut actuel</th>
                <th className="px-4 py-3.5 text-right">Dernière MAJ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => onSelectDossier(d.id)}
                  className="cursor-pointer even:bg-[#F8FAFC] transition-colors hover:bg-[#E6F5FC]"
                >
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#007ACC] tabular-nums whitespace-nowrap">
                    {d.reference}
                  </td>
                  <td className="max-w-sm truncate px-4 py-3 font-semibold text-[#0F172A]">{d.objet}</td>
                  <td className="px-4 py-3 text-xs font-medium text-[#334155] whitespace-nowrap">{d.nature}</td>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#334155] tabular-nums whitespace-nowrap">
                    {formatDateFr(d.dateReception)}
                  </td>
                  <td className="px-4 py-3"><StatusText code={d.statut} statuts={db.statuts} /></td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-medium text-[#334155] tabular-nums whitespace-nowrap">
                    {formatDateFr(d.dateDerniereMaj)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ZeroDocNotice />
    </div>
  );
};
