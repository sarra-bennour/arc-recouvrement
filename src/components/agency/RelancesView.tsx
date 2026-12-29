import React, { useMemo, useState } from 'react';
import { CalendarPlus, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { INTERVENTION_TYPES } from '../../types';
import type { Relance, TypeIntervention } from '../../types';
import { daysBetween, formatDateFr, isOverdue, isToday } from '../../utils/format';
import {
  EmptyState,
  FieldLabel,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

type RelFilter = 'ALL_OPEN' | 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'DONE';

export const RelancesView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db, addRelance, completeRelance, rescheduleRelance } = useApp();
  const [filter, setFilter] = useState<RelFilter>('ALL_OPEN');

  const [createOpen, setCreateOpen] = useState(false);
  const [dossierId, setDossierId] = useState('');
  const [datePrevue, setDatePrevue] = useState(new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
  const [typeAction, setTypeAction] = useState<TypeIntervention>('Relance');
  const [objet, setObjet] = useState('');

  const [completeTarget, setCompleteTarget] = useState<Relance | null>(null);
  const [resultat, setResultat] = useState('');
  const [prochaineDate, setProchaineDate] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState<Relance | null>(null);
  const [newDate, setNewDate] = useState('');

  const dossierMap = useMemo(() => new Map((db?.dossiers ?? []).map((d) => [d.id, d])), [db]);
  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const counts = useMemo(() => {
    const list = db?.relances ?? [];
    const open = list.filter((r) => r.statut === 'A_FAIRE');
    return {
      open: open.length,
      overdue: open.filter((r) => isOverdue(r.datePrevue)).length,
      today: open.filter((r) => isToday(r.datePrevue)).length,
      upcoming: open.filter((r) => !isOverdue(r.datePrevue) && !isToday(r.datePrevue)).length,
      done: list.filter((r) => r.statut === 'EFFECTUEE').length,
    };
  }, [db]);

  const filtered = useMemo(() => {
    if (!db) return [];
    return db.relances
      .filter((r) => {
        if (filter === 'DONE') return r.statut === 'EFFECTUEE';
        if (r.statut !== 'A_FAIRE') return false;
        if (filter === 'OVERDUE') return isOverdue(r.datePrevue);
        if (filter === 'TODAY') return isToday(r.datePrevue);
        if (filter === 'UPCOMING') return !isOverdue(r.datePrevue) && !isToday(r.datePrevue);
        return true;
      })
      .sort((a, b) =>
        filter === 'DONE'
          ? (b.dateRealisation ?? '').localeCompare(a.dateRealisation ?? '')
          : a.datePrevue.localeCompare(b.datePrevue)
      );
  }, [db, filter]);

  if (!db) return null;

  const openCreate = () => {
    setDossierId(db.dossiers[0]?.id ?? '');
    setDatePrevue(new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
    setTypeAction('Relance');
    setObjet('');
    setCreateOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addRelance({ dossierId, datePrevue, typeAction, objet });
    if (res.ok) setCreateOpen(false);
  };

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    const res = completeRelance(completeTarget.id, resultat, prochaineDate || undefined);
    if (res.ok) {
      setCompleteTarget(null);
      setResultat('');
      setProchaineDate('');
    }
  };

  const handleReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    const res = rescheduleRelance(rescheduleTarget.id, newDate);
    if (res.ok) {
      setRescheduleTarget(null);
      setNewDate('');
    }
  };

  const tabs: Array<{ key: RelFilter; label: string; count: number }> = [
    { key: 'ALL_OPEN', label: 'À effectuer', count: counts.open },
    { key: 'OVERDUE', label: 'En retard', count: counts.overdue },
    { key: 'TODAY', label: 'Aujourd’hui', count: counts.today },
    { key: 'UPCOMING', label: 'À venir', count: counts.upcoming },
    { key: 'DONE', label: 'Effectuées', count: counts.done },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planification des relances"
        subtitle="Actions en attente, suivi des retards, enregistrement des résultats et reprogrammation."
        actions={
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <CalendarPlus className="h-4 w-4" />
            <span>Programmer une relance</span>
          </button>
        }
      />

      {/* Segmented filter tabs (interactive controls) */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white p-1.5 shadow-2xs w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              filter === tab.key
                ? tab.key === 'OVERDUE'
                  ? 'bg-[#DC2626] text-white shadow-xs'
                  : 'bg-[#003366] text-white shadow-xs'
                : 'text-[#334155] hover:bg-[#EBF3FA] hover:text-[#003366]'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucune relance dans cette vue"
          description="Toutes les actions de cette catégorie sont traitées ou aucune n’a encore été planifiée."
          action={
            <button type="button" onClick={openCreate} className={btnPrimary}>
              Programmer une relance
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency text-xs font-bold">
                <th className="px-4 py-3.5">Échéance</th>
                <th className="px-4 py-3.5">Dossier & client</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Objet / Résultat</th>
                <th className="px-4 py-3.5">État</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((rel) => {
                const dos = dossierMap.get(rel.dossierId);
                const client = dos ? clientMap.get(dos.clientId) : undefined;
                const overdue = rel.statut === 'A_FAIRE' && isOverdue(rel.datePrevue);
                const today = rel.statut === 'A_FAIRE' && isToday(rel.datePrevue);
                return (
                  <tr
                    key={rel.id}
                    className={`align-top transition-colors ${
                      overdue ? 'bg-[#FEF2F2]/60 hover:bg-[#FEE2E2]/60' : 'even:bg-[#F8FAFC] hover:bg-[#EBF3FA]'
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className={overdue ? 'font-bold text-[#B91C1C]' : today ? 'font-bold text-[#B45309]' : 'font-semibold text-[#334155]'}>
                        {formatDateFr(rel.datePrevue)}
                      </span>
                      {overdue ? (
                        <div className="text-[11px] font-semibold text-[#DC2626]">+{daysBetween(rel.datePrevue)} j</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => dos && onOpenDossier(dos.id)}
                        className="font-mono text-xs font-bold text-[#003366] hover:underline"
                      >
                        {dos?.reference ?? rel.dossierId}
                      </button>
                      <div className="text-xs font-medium text-[#475569]">{client?.nomRaisonSociale ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#1E293B] whitespace-nowrap">{rel.typeAction}</td>
                    <td className="max-w-md px-4 py-3 text-xs">
                      <p className="font-medium text-[#0F172A]">{rel.objet}</p>
                      {rel.resultat ? (
                        <p className="mt-1 font-semibold text-[#047857]">Résultat : {rel.resultat}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold whitespace-nowrap">
                      {rel.statut === 'EFFECTUEE' ? (
                        <span className="text-[#047857]">Effectuée</span>
                      ) : overdue ? (
                        <span className="text-[#B91C1C]">En retard</span>
                      ) : today ? (
                        <span className="text-[#B45309]">Aujourd’hui</span>
                      ) : (
                        <span className="text-[#003366]">À venir</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {rel.statut === 'A_FAIRE' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(rel);
                              setNewDate(rel.datePrevue);
                            }}
                            className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
                          >
                            Reporter
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCompleteTarget(rel);
                              setResultat('');
                              setProchaineDate('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#047857]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Valider</span>
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-xs font-medium text-[#475569] tabular-nums">
                          {formatDateFr(rel.dateRealisation)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Relance Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Programmer une nouvelle relance"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="new-relance-form" className={btnPrimary}>
              Programmer
            </button>
          </>
        }
      >
        <form id="new-relance-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <FieldLabel required>Dossier</FieldLabel>
            <select required value={dossierId} onChange={(e) => setDossierId(e.target.value)} className={inputClass}>
              {db.dossiers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.reference} — {d.objet}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel required>Date prévue</FieldLabel>
              <input type="date" required value={datePrevue} onChange={(e) => setDatePrevue(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel required>Type d’action</FieldLabel>
              <select value={typeAction} onChange={(e) => setTypeAction(e.target.value as TypeIntervention)} className={inputClass}>
                {INTERVENTION_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel required>Objet</FieldLabel>
            <textarea required rows={3} value={objet} onChange={(e) => setObjet(e.target.value)} className={inputClass} />
          </div>
        </form>
      </Modal>

      {/* Complete Relance Modal */}
      <Modal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title="Enregistrer le résultat de la relance"
        subtitle={completeTarget?.objet}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setCompleteTarget(null)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="complete-relance-form" className={btnPrimary}>
              Enregistrer
            </button>
          </>
        }
      >
        <form id="complete-relance-form" onSubmit={handleComplete} className="space-y-4">
          <div>
            <FieldLabel required>Résultat obtenu</FieldLabel>
            <textarea required rows={3} value={resultat} onChange={(e) => setResultat(e.target.value)} placeholder="Décrivez brièvement le retour ou l’action effectuée…" className={inputClass} />
          </div>
          <div>
            <FieldLabel hint="Optionnel">Planifier une prochaine relance le</FieldLabel>
            <input type="date" value={prochaineDate} onChange={(e) => setProchaineDate(e.target.value)} className={inputClass} />
          </div>
        </form>
      </Modal>

      {/* Reschedule Relance Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Actualiser la date de relance"
        subtitle={rescheduleTarget?.objet}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setRescheduleTarget(null)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="reschedule-relance-form" className={btnPrimary}>
              Mettre à jour
            </button>
          </>
        }
      >
        <form id="reschedule-relance-form" onSubmit={handleReschedule} className="space-y-4">
          <div>
            <FieldLabel required>Nouvelle date prévue</FieldLabel>
            <input type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} className={inputClass} />
          </div>
        </form>
      </Modal>
    </div>
  );
};
