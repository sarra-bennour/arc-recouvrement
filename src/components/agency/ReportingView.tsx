import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DOSSIER_NATURES } from '../../types';
import type { DossierPriority, DossierStatusCode } from '../../types';
import { formatDateFr, getStatusLabel } from '../../utils/format';
import { exportDossiersToExcel, exportDossiersToPdf } from '../../utils/export';
import {
  EmptyState,
  FieldLabel,
  MetricTile,
  PageHeader,
  PriorityText,
  StatusText,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

export const ReportingView: React.FC = () => {
  const { db, recordAuditExport, notify } = useApp();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [updatedFrom, setUpdatedFrom] = useState('');
  const [clientFilter, setClientFilter] = useState('ALL');
  const [statutFilter, setStatutFilter] = useState<'ALL' | DossierStatusCode>('ALL');
  const [natureFilter, setNatureFilter] = useState('ALL');
  const [prioFilter, setPrioFilter] = useState<'ALL' | DossierPriority>('ALL');

  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const filtered = useMemo(() => {
    if (!db) return [];
    return db.dossiers
      .filter((d) => {
        if (dateFrom && d.dateReception.slice(0, 10) < dateFrom) return false;
        if (dateTo && d.dateReception.slice(0, 10) > dateTo) return false;
        if (updatedFrom && d.dateDerniereMaj.slice(0, 10) < updatedFrom) return false;
        if (clientFilter !== 'ALL' && d.clientId !== clientFilter) return false;
        if (statutFilter !== 'ALL' && d.statut !== statutFilter) return false;
        if (natureFilter !== 'ALL' && d.nature !== natureFilter) return false;
        if (prioFilter !== 'ALL' && d.priorite !== prioFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(b.dateReception).getTime() - new Date(a.dateReception).getTime());
  }, [db, dateFrom, dateTo, updatedFrom, clientFilter, statutFilter, natureFilter, prioFilter]);

  if (!db) return null;

  const filterSummary = {
    periode:
      dateFrom || dateTo
        ? `${dateFrom ? formatDateFr(dateFrom) : 'Début'} → ${dateTo ? formatDateFr(dateTo) : 'Aujourd’hui'}`
        : 'Toutes périodes',
    client: clientFilter === 'ALL' ? 'Tous les clients' : clientMap.get(clientFilter)?.nomRaisonSociale ?? clientFilter,
    statut: statutFilter === 'ALL' ? 'Tous les statuts' : getStatusLabel(statutFilter, db.statuts),
    nature: natureFilter === 'ALL' ? 'Toutes les natures' : natureFilter,
    priorite: prioFilter === 'ALL' ? 'Toutes les priorités' : prioFilter,
  };

  const clotures = filtered.filter((d) => d.statut === 'CLOTURE').length;
  const enAttente = filtered.filter((d) =>
    ['EN_ATTENTE', 'EN_ATTENTE_REGLEMENT'].includes(d.statut)
  ).length;
  const taux = filtered.length > 0 ? Math.round((clotures / filtered.length) * 100) : 0;

  const handleExportExcel = () => {
    exportDossiersToExcel(filtered, db.clients, db.statuts, filterSummary, db.settings.nomAgence);
    recordAuditExport('Excel', filtered.length);
    notify(`Rapport Excel exporté (${filtered.length} dossier(s)).`, 'success');
  };

  const handleExportPdf = () => {
    exportDossiersToPdf(filtered, db.clients, db.statuts, filterSummary, db.settings.nomAgence);
    recordAuditExport('PDF', filtered.length);
    notify(`Rapport PDF exporté (${filtered.length} dossier(s)).`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reporting et statistiques"
        subtitle="Génération de rapports filtrés exportables au format PDF et Excel (sans notes internes ni pièces jointes)."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filtered.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#047857] bg-[#059669] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-[#047857] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Exporter Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={filtered.length === 0}
              className={btnPrimary}
            >
              <FileText className="h-4 w-4" />
              <span>Exporter PDF</span>
            </button>
          </>
        }
      />

      {/* Filters panel (§7.3) */}
      <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#E2E8F0] bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <FieldLabel>Réception du</FieldLabel>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} />
        </div>
        <div>
          <FieldLabel>Réception au</FieldLabel>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputClass} />
        </div>
        <div>
          <FieldLabel>Client</FieldLabel>
          <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className={inputClass}>
            <option value="ALL">Tous les clients</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>{c.nomRaisonSociale}</option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel>Statut</FieldLabel>
          <select
            value={statutFilter}
            onChange={(e) => setStatutFilter(e.target.value as 'ALL' | DossierStatusCode)}
            className={inputClass}
          >
            <option value="ALL">Tous les statuts</option>
            {db.statuts.map((s) => (
              <option key={s.code} value={s.code}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel>Nature du dossier</FieldLabel>
          <select value={natureFilter} onChange={(e) => setNatureFilter(e.target.value)} className={inputClass}>
            <option value="ALL">Toutes les natures</option>
            {DOSSIER_NATURES.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel>Priorité</FieldLabel>
          <select
            value={prioFilter}
            onChange={(e) => setPrioFilter(e.target.value as 'ALL' | DossierPriority)}
            className={inputClass}
          >
            <option value="ALL">Toutes les priorités</option>
            <option value="Urgente">Urgente</option>
            <option value="Élevée">Élevée</option>
            <option value="Normale">Normale</option>
            <option value="Faible">Faible</option>
          </select>
        </div>
        <div>
          <FieldLabel>Mis à jour depuis le</FieldLabel>
          <input type="date" value={updatedFrom} onChange={(e) => setUpdatedFrom(e.target.value)} className={inputClass} />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setUpdatedFrom('');
              setClientFilter('ALL');
              setStatutFilter('ALL');
              setNatureFilter('ALL');
              setPrioFilter('ALL');
            }}
            className={`${btnSecondary} w-full`}
          >
            Réinitialiser les filtres
          </button>
        </div>
      </div>

      {/* Live summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricTile label="Dossiers sélectionnés" value={filtered.length} tone="accent" />
        <MetricTile label="Clôturés" value={clotures} tone="success" />
        <MetricTile label="En attente" value={enAttente} tone="warning" />
        <MetricTile label="Taux de clôture" value={`${taux} %`} />
      </div>

      {/* Preview table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Aucun résultat pour ce rapport"
          description="Modifiez vos critères de filtrage afin d’inclure au moins un dossier."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency text-xs font-bold">
                <th className="px-4 py-3.5">Référence</th>
                <th className="px-4 py-3.5">Client</th>
                <th className="px-4 py-3.5">Objet</th>
                <th className="px-4 py-3.5">Nature</th>
                <th className="px-4 py-3.5">Réception</th>
                <th className="px-4 py-3.5">Priorité</th>
                <th className="px-4 py-3.5">Statut</th>
                <th className="px-4 py-3.5 text-right">Dernière MAJ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((d) => (
                <tr key={d.id} className="even:bg-[#F8FAFC] hover:bg-[#EBF3FA]">
                  <td className="px-4 py-2.5 font-mono text-xs font-bold text-[#003366] whitespace-nowrap">
                    {d.reference}
                  </td>
                  <td className="px-4 py-2.5 text-xs font-semibold text-[#0F172A]">
                    {clientMap.get(d.clientId)?.nomRaisonSociale ?? '—'}
                  </td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-xs text-[#1E293B]">{d.objet}</td>
                  <td className="px-4 py-2.5 text-xs text-[#475569] whitespace-nowrap">{d.nature}</td>
                  <td className="px-4 py-2.5 font-mono text-xs font-medium text-[#334155] tabular-nums whitespace-nowrap">
                    {formatDateFr(d.dateReception)}
                  </td>
                  <td className="px-4 py-2.5"><PriorityText priority={d.priorite} /></td>
                  <td className="px-4 py-2.5"><StatusText code={d.statut} statuts={db.statuts} /></td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs font-medium text-[#334155] tabular-nums whitespace-nowrap">
                    {formatDateFr(d.dateDerniereMaj)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
