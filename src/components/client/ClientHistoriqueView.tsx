import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeFr, getStatusLabel } from '../../utils/format';
import { EmptyState, PageHeader } from '../ui/Primitives';

export const ClientHistoriqueView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db, getAccessibleDossiers } = useApp();
  const myDossiers = useMemo(() => getAccessibleDossiers(), [getAccessibleDossiers]);

  const entries = useMemo(() => {
    if (!db) return [];
    const allowedIds = new Set(myDossiers.map((d) => d.id));
    // RG09: strictly published steps only
    return db.historique
      .filter((h) => allowedIds.has(h.dossierId) && h.publieAuClient)
      .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime());
  }, [db, myDossiers]);

  if (!db) return null;
  const dossierMap = new Map(myDossiers.map((d) => [d.id, d]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Historique des étapes publiées"
        subtitle="Chronologie complète des étapes validées et communiquées par l’agence sur l’ensemble de vos dossiers."
      />

      {entries.length === 0 ? (
        <EmptyState
          title="Aucune étape publiée"
          description="Les mises à jour validées par l’agence apparaîtront ici automatiquement."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#9BD4EB] bg-white shadow-xs">
          <div className="border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-5 py-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#0A4B63]">
              Chronologie communicable ({entries.length})
            </h2>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {entries.map((h, idx) => {
              const dos = dossierMap.get(h.dossierId);
              return (
                <div
                  key={h.id}
                  className={`px-5 py-4 ${idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'} hover:bg-[#E6F5FC]/60 transition-colors`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => dos && onOpenDossier(dos.id)}
                        className="rounded-md border border-[#5CC0E6] bg-[#E6F5FC] px-2 py-0.5 font-mono font-bold text-[#007ACC] hover:bg-[#D4EFFA] cursor-pointer"
                      >
                        {dos?.reference ?? '—'}
                      </button>
                      <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                      <span className="font-bold text-[#0F172A]">
                        {getStatusLabel(h.nouveauStatut, db.statuts)}
                      </span>
                    </div>
                    <span className="font-mono font-medium text-[#475569] tabular-nums">
                      {formatDateTimeFr(h.dateHeure)}
                    </span>
                  </div>
                  {h.observationClient ? (
                    <p className="mt-2 rounded-lg border border-[#D4EFFA] bg-[#E6F5FC]/70 px-3 py-2 text-sm leading-relaxed text-[#0A4B63]">
                      {h.observationClient}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
