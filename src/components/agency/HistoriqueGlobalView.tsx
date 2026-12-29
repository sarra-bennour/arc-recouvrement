import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeFr, getStatusLabel } from '../../utils/format';
import { EmptyState, PageHeader, inputClass } from '../ui/Primitives';

export const HistoriqueGlobalView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db } = useApp();
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'ALL' | 'PUBLIED' | 'INTERNAL'>('ALL');
  const [clientFilter, setClientFilter] = useState('ALL');

  const dossierMap = useMemo(() => new Map((db?.dossiers ?? []).map((d) => [d.id, d])), [db]);
  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.historique
      .filter((h) => {
        const dos = dossierMap.get(h.dossierId);
        if (visibilityFilter === 'PUBLIED' && !h.publieAuClient) return false;
        if (visibilityFilter === 'INTERNAL' && h.publieAuClient) return false;
        if (clientFilter !== 'ALL' && dos?.clientId !== clientFilter) return false;
        if (!q) return true;
        const client = dos ? clientMap.get(dos.clientId) : undefined;
        return (
          (dos?.reference.toLowerCase().includes(q) ?? false) ||
          (client?.nomRaisonSociale.toLowerCase().includes(q) ?? false) ||
          h.auteurNom.toLowerCase().includes(q) ||
          h.observationInterne.toLowerCase().includes(q) ||
          h.observationClient.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime());
  }, [db, search, visibilityFilter, clientFilter, dossierMap, clientMap]);

  if (!db) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Historique des traitements"
        subtitle="Traçabilité chronologique des changements de statut et des observations internes ou publiées (RG06–RG09)."
      />

      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Référence dossier, client, auteur ou mot-clé…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className={`${inputClass} sm:w-52`} aria-label="Client">
          <option value="ALL">Tous clients</option>
          {db.clients.map((c) => (
            <option key={c.id} value={c.id}>{c.nomRaisonSociale}</option>
          ))}
        </select>
        <select
          value={visibilityFilter}
          onChange={(e) => setVisibilityFilter(e.target.value as 'ALL' | 'PUBLIED' | 'INTERNAL')}
          className={`${inputClass} sm:w-52`}
          aria-label="Visibilité"
        >
          <option value="ALL">Toutes visibilités</option>
          <option value="PUBLIED">Publiés au client</option>
          <option value="INTERNAL">Internes uniquement</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucune entrée d’historique"
          description="Aucun mouvement ne correspond à vos filtres actuels."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency text-xs font-bold">
                <th className="px-4 py-3.5">Date & heure</th>
                <th className="px-4 py-3.5">Dossier & client</th>
                <th className="px-4 py-3.5">Transition</th>
                <th className="px-4 py-3.5">Auteur</th>
                <th className="px-4 py-3.5">Visibilité</th>
                <th className="px-4 py-3.5">Observations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((h) => {
                const dos = dossierMap.get(h.dossierId);
                const client = dos ? clientMap.get(dos.clientId) : undefined;
                return (
                  <tr key={h.id} className="align-top even:bg-[#F8FAFC] hover:bg-[#EBF3FA]">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDateTimeFr(h.dateHeure)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => dos && onOpenDossier(dos.id)}
                        className="font-mono text-xs font-bold text-[#003366] hover:underline"
                      >
                        {dos?.reference ?? h.dossierId}
                      </button>
                      <div className="text-xs font-medium text-[#475569]">{client?.nomRaisonSociale ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                      {h.ancienStatut
                        ? `${getStatusLabel(h.ancienStatut, db.statuts)} → ${getStatusLabel(h.nouveauStatut, db.statuts)}`
                        : `Création (${getStatusLabel(h.nouveauStatut, db.statuts)})`}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#334155] whitespace-nowrap">{h.auteurNom}</td>
                    <td className="px-4 py-3 text-xs font-bold whitespace-nowrap">
                      <span className={h.publieAuClient ? 'text-[#007ACC]' : 'text-[#B45309]'}>
                        {h.publieAuClient ? 'Publié au client' : 'Interne agence'}
                      </span>
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs leading-relaxed">
                      {h.observationInterne ? (
                        <p className="text-[#92400E]">
                          <strong className="font-semibold">Interne :</strong> {h.observationInterne}
                        </p>
                      ) : null}
                      {h.publieAuClient && h.observationClient ? (
                        <p className="mt-0.5 text-[#007ACC]">
                          <strong className="font-semibold">Client :</strong> {h.observationClient}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
