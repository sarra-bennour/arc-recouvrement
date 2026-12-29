import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { INTERVENTION_TYPES } from '../../types';
import type { TypeIntervention } from '../../types';
import { formatDateFr } from '../../utils/format';
import {
  EmptyState,
  FieldLabel,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

export const OperationsView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db, addOperationSuivi } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeIntervention>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [dossierId, setDossierId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [typeIntervention, setTypeIntervention] = useState<TypeIntervention>('Appel téléphonique');
  const [description, setDescription] = useState('');
  const [resultat, setResultat] = useState('');
  const [prochaineAction, setProchaineAction] = useState('');
  const [dateProchaineAction, setDateProchaineAction] = useState('');
  const [publieAuClient, setPublieAuClient] = useState(false);
  const [creerRelanceAuto, setCreerRelanceAuto] = useState(true);

  const dossierMap = useMemo(() => new Map((db?.dossiers ?? []).map((d) => [d.id, d])), [db]);
  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.operations
      .filter((op) => {
        if (typeFilter !== 'ALL' && op.typeIntervention !== typeFilter) return false;
        if (!q) return true;
        const dos = dossierMap.get(op.dossierId);
        const client = dos ? clientMap.get(dos.clientId) : undefined;
        return (
          (dos?.reference.toLowerCase().includes(q) ?? false) ||
          (client?.nomRaisonSociale.toLowerCase().includes(q) ?? false) ||
          op.description.toLowerCase().includes(q) ||
          op.resultat.toLowerCase().includes(q) ||
          op.typeIntervention.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [db, search, typeFilter, dossierMap, clientMap]);

  if (!db) return null;

  const openModal = () => {
    setDossierId(db.dossiers[0]?.id ?? '');
    setDate(new Date().toISOString().slice(0, 10));
    setTypeIntervention('Appel téléphonique');
    setDescription('');
    setResultat('');
    setProchaineAction('');
    setDateProchaineAction('');
    setPublieAuClient(false);
    setCreerRelanceAuto(true);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addOperationSuivi({
      dossierId,
      date: new Date(date).toISOString(),
      typeIntervention,
      description,
      resultat,
      prochaineAction,
      dateProchaineAction: dateProchaineAction || undefined,
      publieAuClient,
      creerRelanceAuto: creerRelanceAuto && Boolean(dateProchaineAction),
    });
    if (res.ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opérations de suivi"
        subtitle="Enregistrement des interventions réalisées sur les dossiers (appels, emails, courriers, négociations, démarches)."
        actions={
          <button type="button" onClick={openModal} className={btnPrimary}>
            <Plus className="h-4 w-4" />
            <span>Nouvelle intervention</span>
          </button>
        }
      />

      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par dossier, client, description ou résultat…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TypeIntervention)}
          className={`${inputClass} sm:w-60`}
          aria-label="Filtrer par type d’intervention"
        >
          <option value="ALL">Tous types d’intervention</option>
          {INTERVENTION_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucune opération enregistrée"
          description="Saisissez votre première intervention pour alimenter le suivi opérationnel des dossiers."
          action={
            <button type="button" onClick={openModal} className={btnPrimary}>
              Saisir une intervention
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency text-xs font-bold">
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Dossier & client</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Description & résultat</th>
                <th className="px-4 py-3.5">Prochaine action</th>
                <th className="px-4 py-3.5">Visibilité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((op) => {
                const dos = dossierMap.get(op.dossierId);
                const client = dos ? clientMap.get(dos.clientId) : undefined;
                return (
                  <tr key={op.id} className="align-top even:bg-[#F8FAFC] hover:bg-[#EBF3FA]">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDateFr(op.date)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => dos && onOpenDossier(dos.id)}
                        className="font-mono text-xs font-bold text-[#003366] hover:underline"
                      >
                        {dos?.reference ?? op.dossierId}
                      </button>
                      <div className="text-xs font-medium text-[#475569]">{client?.nomRaisonSociale ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                      {op.typeIntervention}
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs leading-relaxed">
                      <p className="font-medium text-[#0F172A]">{op.description}</p>
                      {op.resultat ? (
                        <p className="mt-1 text-[#047857] font-medium">Résultat : {op.resultat}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#334155]">
                      <div className="font-medium">{op.prochaineAction || '—'}</div>
                      {op.dateProchaineAction ? (
                        <div className="font-mono text-[11px] text-[#003366] font-semibold tabular-nums">
                          {formatDateFr(op.dateProchaineAction)}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold whitespace-nowrap">
                      <span className={op.publieAuClient ? 'text-[#007ACC]' : 'text-[#B45309]'}>
                        {op.publieAuClient ? 'Publié' : 'Interne'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Saisir une opération de suivi"
        subtitle="Les observations internes ne sont jamais exposées automatiquement au client (§5.1)."
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="global-op-form" className={btnPrimary}>
              Enregistrer
            </button>
          </>
        }
      >
        <form id="global-op-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel required>Dossier concerné</FieldLabel>
              <select required value={dossierId} onChange={(e) => setDossierId(e.target.value)} className={inputClass}>
                {db.dossiers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.reference} — {d.objet}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Date d’intervention</FieldLabel>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div>
            <FieldLabel required>Type d’intervention</FieldLabel>
            <select
              value={typeIntervention}
              onChange={(e) => setTypeIntervention(e.target.value as TypeIntervention)}
              className={inputClass}
            >
              {INTERVENTION_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel required>Description synthétique</FieldLabel>
            <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </div>

          <div>
            <FieldLabel>Résultat</FieldLabel>
            <input value={resultat} onChange={(e) => setResultat(e.target.value)} className={inputClass} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Prochaine action prévue</FieldLabel>
              <input value={prochaineAction} onChange={(e) => setProchaineAction(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel>Date de la prochaine action</FieldLabel>
              <input type="date" value={dateProchaineAction} onChange={(e) => setDateProchaineAction(e.target.value)} className={inputClass} />
            </div>
          </div>

          {dateProchaineAction ? (
            <label className="flex items-center gap-2 text-xs text-[#334155]">
              <input type="checkbox" checked={creerRelanceAuto} onChange={(e) => setCreerRelanceAuto(e.target.checked)} className="h-4 w-4 rounded" />
              <span>Programmer automatiquement une relance à cette date</span>
            </label>
          ) : null}

          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <input type="checkbox" checked={publieAuClient} onChange={(e) => setPublieAuClient(e.target.checked)} className="h-4 w-4 rounded" />
            <span>Publier une synthèse communicable sur le portail client</span>
          </label>
        </form>
      </Modal>
    </div>
  );
};
