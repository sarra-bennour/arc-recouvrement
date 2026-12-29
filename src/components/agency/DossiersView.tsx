import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Table } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DOSSIER_NATURES } from '../../types';
import type { DossierPriority, DossierStatusCode } from '../../types';
import { daysBetween, formatDateFr } from '../../utils/format';
import {
  downloadExcelImportTemplate,
  parseDossiersSpreadsheet,
  type ParsedImportDossier,
} from '../../utils/export';
import {
  EmptyState,
  FieldLabel,
  Modal,
  PageHeader,
  PriorityText,
  StatusText,
  ZeroDocNotice,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';
import { DossierDetailView } from './DossierDetailView';

export const DossiersView: React.FC<{
  selectedDossierId: string | null;
  onSelectDossier: (id: string | null) => void;
}> = ({ selectedDossierId, onSelectDossier }) => {
  const { db, createDossier, importStructuredDossiers } = useApp();

  // Combined search filters (§8)
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('ALL');
  const [statutFilter, setStatutFilter] = useState<'ALL' | DossierStatusCode>('ALL');
  const [natureFilter, setNatureFilter] = useState('ALL');
  const [prioFilter, setPrioFilter] = useState<'ALL' | DossierPriority>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [staleOnly, setStaleOnly] = useState(false);

  // Create dossier modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cClientId, setCClientId] = useState('');
  const [cRefExt, setCRefExt] = useState('');
  const [cObjet, setCObjet] = useState('');
  const [cNature, setCNature] = useState<string>(DOSSIER_NATURES[0]);
  const [cDateRec, setCDateRec] = useState(new Date().toISOString().slice(0, 10));
  const [cPrio, setCPrio] = useState<DossierPriority>('Normale');
  const [cStatut, setCStatut] = useState<DossierStatusCode>('NOUVEAU');
  const [cObsInt, setCObsInt] = useState('');
  const [cObsCom, setCObsCom] = useState('');
  const [cPublier, setCPublier] = useState(true);
  const [cError, setCError] = useState<string | null>(null);

  // Structured tabular import modal (§11 — zero file archival)
  const [importOpen, setImportOpen] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedImportDossier[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    const staleDays = db.settings.seuilSansMajJours || 7;
    return db.dossiers
      .filter((d) => {
        if (clientFilter !== 'ALL' && d.clientId !== clientFilter) return false;
        if (statutFilter !== 'ALL' && d.statut !== statutFilter) return false;
        if (natureFilter !== 'ALL' && d.nature !== natureFilter) return false;
        if (prioFilter !== 'ALL' && d.priorite !== prioFilter) return false;
        if (dateFrom && d.dateReception.slice(0, 10) < dateFrom) return false;
        if (dateTo && d.dateReception.slice(0, 10) > dateTo) return false;
        if (
          staleOnly &&
          (['CLOTURE', 'REJETE', 'TRAITE'].includes(d.statut) ||
            daysBetween(d.dateDerniereMaj) < staleDays)
        ) {
          return false;
        }
        if (!q) return true;
        const client = clientMap.get(d.clientId);
        return (
          d.reference.toLowerCase().includes(q) ||
          d.referenceExterne.toLowerCase().includes(q) ||
          d.objet.toLowerCase().includes(q) ||
          d.nature.toLowerCase().includes(q) ||
          (client?.nomRaisonSociale.toLowerCase().includes(q) ?? false) ||
          (client?.reference.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => new Date(b.dateDerniereMaj).getTime() - new Date(a.dateDerniereMaj).getTime());
  }, [db, search, clientFilter, statutFilter, natureFilter, prioFilter, dateFrom, dateTo, staleOnly, clientMap]);

  if (!db) return null;

  if (selectedDossierId) {
    return (
      <DossierDetailView
        dossierId={selectedDossierId}
        onBack={() => onSelectDossier(null)}
      />
    );
  }

  const handleOpenCreate = () => {
    setCClientId(db.clients[0]?.id ?? '');
    setCRefExt('');
    setCObjet('');
    setCNature(DOSSIER_NATURES[0]);
    setCDateRec(new Date().toISOString().slice(0, 10));
    setCPrio('Normale');
    setCStatut('NOUVEAU');
    setCObsInt('');
    setCObsCom('');
    setCPublier(true);
    setCError(null);
    setCreateOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setCError(null);
    const res = createDossier({
      clientId: cClientId,
      referenceExterne: cRefExt,
      objet: cObjet,
      nature: cNature,
      dateReception: new Date(cDateRec).toISOString(),
      priorite: cPrio,
      statut: cStatut,
      observationInterne: cObsInt,
      observationCommunicable: cObsCom,
      publierObservationInitiale: cPublier,
    });
    if (!res.ok) {
      setCError(res.error || 'Création impossible.');
      return;
    }
    setCreateOpen(false);
    if (res.dossier) onSelectDossier(res.dossier.id);
  };

  const handleImportSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseDossiersSpreadsheet(file, db.clients);
      setParsedRows(rows);
      if (rows.length === 0) setImportError('Aucune ligne détectée dans le tableur.');
    } catch {
      setImportError('Format de tableur non reconnu (.xlsx ou .csv requis).');
    } finally {
      e.target.value = '';
    }
  };

  const confirmImport = () => {
    importStructuredDossiers(parsedRows);
    setParsedRows([]);
    setImportOpen(false);
  };

  const resetFilters = () => {
    setSearch('');
    setClientFilter('ALL');
    setStatutFilter('ALL');
    setNatureFilter('ALL');
    setPrioFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setStaleOnly(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Liste des dossiers"
        subtitle="Moteur de recherche multicritères, affectation aux clients et suivi des statuts."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setParsedRows([]);
                setImportError(null);
                setImportOpen(true);
              }}
              className={btnSecondary}
            >
              <Table className="h-4 w-4" />
              <span>Import tabulaire</span>
            </button>
            <button type="button" onClick={handleOpenCreate} className={btnPrimary}>
              <Plus className="h-4 w-4" />
              <span>Nouveau dossier</span>
            </button>
          </>
        }
      />

      {/* Combined search & filters (§8) */}
      <div className="space-y-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#003366]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Référence, réf. externe, client, objet ou nature…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className={`${inputClass} lg:w-52`} aria-label="Client">
            <option value="ALL">Tous clients</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>{c.nomRaisonSociale}</option>
            ))}
          </select>
          <select
            value={statutFilter}
            onChange={(e) => setStatutFilter(e.target.value as 'ALL' | DossierStatusCode)}
            className={`${inputClass} lg:w-52`}
            aria-label="Statut"
          >
            <option value="ALL">Tous statuts</option>
            {db.statuts.map((s) => (
              <option key={s.code} value={s.code}>{s.label}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select value={natureFilter} onChange={(e) => setNatureFilter(e.target.value)} className={inputClass} aria-label="Nature">
            <option value="ALL">Toutes natures</option>
            {DOSSIER_NATURES.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <select value={prioFilter} onChange={(e) => setPrioFilter(e.target.value as 'ALL' | DossierPriority)} className={inputClass} aria-label="Priorité">
            <option value="ALL">Toutes priorités</option>
            <option value="Urgente">Urgente</option>
            <option value="Élevée">Élevée</option>
            <option value="Normale">Normale</option>
            <option value="Faible">Faible</option>
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} aria-label="Reçus à partir du" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputClass} aria-label="Reçus jusqu’au" />
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2">
            <label className="flex items-center gap-2 text-xs font-medium text-[#1E293B]">
              <input
                type="checkbox"
                checked={staleOnly}
                onChange={(e) => setStaleOnly(e.target.checked)}
                className="h-4 w-4 rounded border-[#64748B]"
              />
              <span>Sans MAJ ≥ {db.settings.seuilSansMajJours} j</span>
            </label>
            <button type="button" onClick={resetFilters} className="text-xs font-bold text-[#003366] hover:underline whitespace-nowrap shrink-0">
              Effacer
            </button>
          </div>
        </div>
      </div>

      {/* Results table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Aucun dossier correspondant"
          description="Ajustez vos filtres ou créez un nouveau dossier rattaché à un client existant."
          action={
            <button type="button" onClick={handleOpenCreate} className={btnPrimary}>
              Créer un dossier
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency text-xs font-bold">
                <th className="px-4 py-3.5">Référence</th>
                <th className="px-4 py-3.5">Client</th>
                <th className="px-4 py-3.5">Objet & nature</th>
                <th className="px-4 py-3.5">Réf. externe</th>
                <th className="px-4 py-3.5">Réception</th>
                <th className="px-4 py-3.5">Priorité</th>
                <th className="px-4 py-3.5">Statut</th>
                <th className="px-4 py-3.5 text-right">Dernière MAJ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((d) => {
                const client = clientMap.get(d.clientId);
                const stale =
                  !['CLOTURE', 'REJETE', 'TRAITE'].includes(d.statut) &&
                  daysBetween(d.dateDerniereMaj) >= (db.settings.seuilSansMajJours || 7);
                return (
                  <tr
                    key={d.id}
                    onClick={() => onSelectDossier(d.id)}
                    className="cursor-pointer even:bg-[#F8FAFC] transition-colors hover:bg-[#EBF3FA]"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#003366] tabular-nums whitespace-nowrap">
                      {d.reference}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-semibold text-[#0F172A]">{client?.nomRaisonSociale ?? '—'}</div>
                      <div className="font-mono text-[11px] font-medium text-[#007ACC]">{client?.reference}</div>
                    </td>
                    <td className="max-w-[280px] px-4 py-3">
                      <div className="truncate font-medium text-[#0F172A]">{d.objet}</div>
                      <div className="text-xs text-[#475569]">{d.nature}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#334155] whitespace-nowrap">
                      {d.referenceExterne || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#334155] tabular-nums whitespace-nowrap">
                      {formatDateFr(d.dateReception)}
                    </td>
                    <td className="px-4 py-3">
                      <PriorityText priority={d.priorite} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusText code={d.statut} statuts={db.statuts} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className={stale ? 'font-bold text-[#B45309]' : 'font-medium text-[#334155]'}>
                        {formatDateFr(d.dateDerniereMaj)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-[#B6CCE0] bg-[#EBF3FA] px-4 py-2.5 text-xs font-medium text-[#003366]">
            <span className="tabular-nums font-semibold">{filtered.length} dossier(s) affiché(s)</span>
            <span>Cliquez sur une ligne pour ouvrir la fiche détaillée et son historique.</span>
          </div>
        </div>
      )}

      {/* Create dossier modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Créer un nouveau dossier"
        subtitle="Une référence unique (RG03) sera générée automatiquement. Aucune pièce jointe n’est demandée."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="create-dossier-form" className={btnPrimary}>
              Créer le dossier
            </button>
          </>
        }
      >
        <form id="create-dossier-form" onSubmit={handleCreate} className="space-y-4">
          {cError ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {cError}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="dos-client" required>Client associé (RG04)</FieldLabel>
              <select id="dos-client" required value={cClientId} onChange={(e) => setCClientId(e.target.value)} className={inputClass}>
                {db.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.reference} — {c.nomRaisonSociale}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="dos-refext">Référence externe client</FieldLabel>
              <input id="dos-refext" value={cRefExt} onChange={(e) => setCRefExt(e.target.value)} placeholder="Ex. FAC-2026-104" className={inputClass} />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="dos-objet" required>Objet du dossier</FieldLabel>
            <input id="dos-objet" required value={cObjet} onChange={(e) => setCObjet(e.target.value)} placeholder="Description synthétique du dossier" className={inputClass} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="dos-nature" required>Nature du dossier</FieldLabel>
              <select id="dos-nature" value={cNature} onChange={(e) => setCNature(e.target.value)} className={inputClass}>
                {DOSSIER_NATURES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="dos-date" required>Date de réception</FieldLabel>
              <input id="dos-date" type="date" required value={cDateRec} onChange={(e) => setCDateRec(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="dos-prio" required>Priorité</FieldLabel>
              <select id="dos-prio" value={cPrio} onChange={(e) => setCPrio(e.target.value as DossierPriority)} className={inputClass}>
                <option value="Faible">Faible</option>
                <option value="Normale">Normale</option>
                <option value="Élevée">Élevée</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="dos-statut" required>Statut initial (RG05)</FieldLabel>
              <select id="dos-statut" value={cStatut} onChange={(e) => setCStatut(e.target.value as DossierStatusCode)} className={inputClass}>
                {db.statuts.filter((s) => s.active).map((s) => (
                  <option key={s.code} value={s.code}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="dos-obs-int" hint="Strictement interne">Observation interne</FieldLabel>
            <textarea id="dos-obs-int" rows={2} value={cObsInt} onChange={(e) => setCObsInt(e.target.value)} className={inputClass} />
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
            <label className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
              <input type="checkbox" checked={cPublier} onChange={(e) => setCPublier(e.target.checked)} className="h-4 w-4 rounded" />
              <span>Publier l’ouverture et l’observation initiale sur le portail client</span>
            </label>
            {cPublier ? (
              <textarea
                rows={2}
                value={cObsCom}
                onChange={(e) => setCObsCom(e.target.value)}
                placeholder="Ex. Votre dossier a bien été enregistré et sera pris en charge prochainement."
                className={inputClass}
              />
            ) : null}
          </div>

          <ZeroDocNotice compact />
        </form>
      </Modal>

      {/* Structured Excel Import Modal (§11 — strictly in-memory, zero file retention) */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import tabulaire de données structurées"
        subtitle="Conformément au TDR (§11), le tableur n’est jamais conservé ni archivé. Seules les lignes structurées valides sont intégrées."
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setImportOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button
              type="button"
              onClick={confirmImport}
              disabled={parsedRows.filter((r) => r.valide).length === 0}
              className={btnPrimary}
            >
              Intégrer {parsedRows.filter((r) => r.valide).length} ligne(s) valide(s)
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="text-xs text-[#475569]">
              Colonnes reconnues : <span className="font-mono text-[#0F172A]">RefClient, RefExterne, Objet, Nature, DateReception, Priorite, ObservationInterne, ObservationCommunicable</span>
            </div>
            <button type="button" onClick={downloadExcelImportTemplate} className={btnSecondary}>
              <Download className="h-3.5 w-3.5" />
              <span>Télécharger le modèle Excel</span>
            </button>
          </div>

          <div>
            <FieldLabel htmlFor="excel-parse-input">
              Lire un fichier tableur en mémoire (.xlsx ou .csv) — non archivé
            </FieldLabel>
            <input
              id="excel-parse-input"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportSpreadsheet}
              className="block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#334155] file:mr-4 file:rounded-md file:border-0 file:bg-[#EBF3FA] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#003366]"
            />
          </div>

          {importError ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {importError}
            </div>
          ) : null}

          {parsedRows.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B]">
                  <tr className="border-b border-[#E2E8F0]">
                    <th className="px-3 py-2">Validation</th>
                    <th className="px-3 py-2">Réf. client</th>
                    <th className="px-3 py-2">Objet</th>
                    <th className="px-3 py-2">Nature</th>
                    <th className="px-3 py-2">Priorité</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {parsedRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">
                        {row.valide ? (
                          <span className="font-medium text-[#15803D]">Valide</span>
                        ) : (
                          <span className="font-medium text-[#B91C1C]">{row.erreur}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono">{row.clientRef || '—'}</td>
                      <td className="px-3 py-2">{row.objet || '—'}</td>
                      <td className="px-3 py-2">{row.nature}</td>
                      <td className="px-3 py-2">{row.priorite}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
};
