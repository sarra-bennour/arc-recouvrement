import React, { useState } from 'react';
import { ArrowLeft, CalendarPlus, Eye, EyeOff, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DOSSIER_NATURES, INTERVENTION_TYPES } from '../../types';
import type { DossierPriority, DossierStatusCode, TypeIntervention } from '../../types';
import { formatDateFr, formatDateTimeFr, getStatusLabel, isOverdue, toDateInputValue } from '../../utils/format';
import {
  FieldLabel,
  Modal,
  PriorityText,
  StatusText,
  ZeroDocNotice,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

export const DossierDetailView: React.FC<{
  dossierId: string;
  onBack: () => void;
}> = ({ dossierId, onBack }) => {
  const { db, updateDossierInfo, updateDossierStatus, addOperationSuivi, addRelance } = useApp();

  const dossier = db?.dossiers.find((d) => d.id === dossierId) ?? null;
  const client = dossier && db ? db.clients.find((c) => c.id === dossier.clientId) ?? null : null;

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [opModalOpen, setOpModalOpen] = useState(false);
  const [relModalOpen, setRelModalOpen] = useState(false);

  // Status update form (RG06, RG07, RG08, RG09, RG13, RG14, RG15)
  const [nextStatut, setNextStatut] = useState<DossierStatusCode>(dossier?.statut ?? 'NOUVEAU');
  const [obsInterne, setObsInterne] = useState('');
  const [obsClient, setObsClient] = useState('');
  const [publieAuClient, setPublieAuClient] = useState(true);
  const [motifRejet, setMotifRejet] = useState('');
  const [motifSuspension, setMotifSuspension] = useState('');
  const [autorisationReouverture, setAutorisationReouverture] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Edit info form
  const [editRefExt, setEditRefExt] = useState('');
  const [editObjet, setEditObjet] = useState('');
  const [editNature, setEditNature] = useState('');
  const [editDateRec, setEditDateRec] = useState('');
  const [editPrio, setEditPrio] = useState<DossierPriority>('Normale');
  const [editObsInt, setEditObsInt] = useState('');
  const [editObsCom, setEditObsCom] = useState('');

  // Operation form
  const [opType, setOpType] = useState<TypeIntervention>('Appel téléphonique');
  const [opDate, setOpDate] = useState(new Date().toISOString().slice(0, 10));
  const [opDesc, setOpDesc] = useState('');
  const [opRes, setOpRes] = useState('');
  const [opNext, setOpNext] = useState('');
  const [opNextDate, setOpNextDate] = useState('');
  const [opPublier, setOpPublier] = useState(false);
  const [opCreateRel, setOpCreateRel] = useState(true);

  // Relance form
  const [relDate, setRelDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [relType, setRelType] = useState<TypeIntervention>('Relance');
  const [relObjet, setRelObjet] = useState('');

  if (!db || !dossier) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onBack} className={btnSecondary}>
          <ArrowLeft className="h-4 w-4" /> Retour aux dossiers
        </button>
        <p className="text-sm text-[#64748B]">Dossier introuvable.</p>
      </div>
    );
  }

  const history = db.historique
    .filter((h) => h.dossierId === dossier.id)
    .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime());

  const operations = db.operations
    .filter((o) => o.dossierId === dossier.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const relances = db.relances
    .filter((r) => r.dossierId === dossier.id)
    .sort((a, b) => a.datePrevue.localeCompare(b.datePrevue));

  const openStatusModal = () => {
    setNextStatut(dossier.statut);
    setObsInterne('');
    setObsClient('');
    setPublieAuClient(true);
    setMotifRejet('');
    setMotifSuspension('');
    setAutorisationReouverture(false);
    setStatusError(null);
    setStatusModalOpen(true);
  };

  const openEditModal = () => {
    setEditRefExt(dossier.referenceExterne);
    setEditObjet(dossier.objet);
    setEditNature(dossier.nature);
    setEditDateRec(toDateInputValue(dossier.dateReception));
    setEditPrio(dossier.priorite);
    setEditObsInt(dossier.observationInterne);
    setEditObsCom(dossier.observationCommunicable);
    setEditModalOpen(true);
  };

  const submitStatus = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    const res = updateDossierStatus({
      dossierId: dossier.id,
      nouveauStatut: nextStatut,
      observationInterne: obsInterne,
      observationClient: obsClient,
      publieAuClient,
      motifRejet,
      motifSuspensionInterne: motifSuspension,
      autorisationReouverture,
    });
    if (!res.ok) {
      setStatusError(res.error || 'Mise à jour refusée.');
      return;
    }
    setStatusModalOpen(false);
  };

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateDossierInfo(dossier.id, {
      referenceExterne: editRefExt,
      objet: editObjet,
      nature: editNature,
      dateReception: new Date(editDateRec).toISOString(),
      priorite: editPrio,
      observationInterne: editObsInt,
      observationCommunicable: editObsCom,
    });
    setEditModalOpen(false);
  };

  const submitOp = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addOperationSuivi({
      dossierId: dossier.id,
      date: new Date(opDate).toISOString(),
      typeIntervention: opType,
      description: opDesc,
      resultat: opRes,
      prochaineAction: opNext,
      dateProchaineAction: opNextDate || undefined,
      publieAuClient: opPublier,
      creerRelanceAuto: opCreateRel && Boolean(opNextDate),
    });
    if (res.ok) {
      setOpModalOpen(false);
      setOpDesc('');
      setOpRes('');
      setOpNext('');
      setOpNextDate('');
      setOpPublier(false);
    }
  };

  const submitRel = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addRelance({
      dossierId: dossier.id,
      datePrevue: relDate,
      typeAction: relType,
      objet: relObjet,
    });
    if (res.ok) {
      setRelModalOpen(false);
      setRelObjet('');
    }
  };

  const isReopening = dossier.statut === 'CLOTURE' && nextStatut !== 'CLOTURE';

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & actions */}
      <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Retour à la liste des dossiers</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-[#0F172A]">
              {dossier.reference}
            </h1>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <StatusText code={dossier.statut} statuts={db.statuts} />
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <PriorityText priority={dossier.priorite} />
          </div>
          <p className="mt-1 text-base text-[#334155]">{dossier.objet}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onClick={openEditModal} className={btnSecondary}>
            Modifier la fiche
          </button>
          <button type="button" onClick={() => setOpModalOpen(true)} className={btnSecondary}>
            <Plus className="h-4 w-4" />
            <span>Intervention</span>
          </button>
          <button type="button" onClick={() => setRelModalOpen(true)} className={btnSecondary}>
            <CalendarPlus className="h-4 w-4" />
            <span>Relance</span>
          </button>
          <button type="button" onClick={openStatusModal} className={btnPrimary}>
            Mettre à jour le statut
          </button>
        </div>
      </div>

      {/* Essential Metadata grid with distinct read-only display fields */}
      <div className="rounded-xl border-[1.5px] border-[#CBD5E1] bg-white p-5 shadow-xs">
        <dl className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="display-field">
            <dt className="text-[11px] font-semibold text-[#475569]">Client associé</dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">{client?.nomRaisonSociale ?? '—'}</dd>
            <dd className="font-mono text-xs font-medium text-[#007ACC]">{client?.reference}</dd>
          </div>
          <div className="display-field">
            <dt className="text-[11px] font-semibold text-[#475569]">Référence externe</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">{dossier.referenceExterne || '—'}</dd>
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
            <dt className="text-[11px] font-semibold text-[#475569]">Date de création</dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
              {formatDateFr(dossier.dateCreation)}
            </dd>
          </div>
          <div className="display-field">
            <dt className="text-[11px] font-semibold text-[#475569]">Dernière mise à jour</dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#003366]">
              {formatDateTimeFr(dossier.dateDerniereMaj)}
            </dd>
          </div>
        </dl>

        {/* Strict, unmistakable color separation of Internal (Amber) vs Published (Cobalt-Teal) */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t-[1.5px] border-[#E2E8F0] pt-5 md:grid-cols-2">
          <div className="rounded-xl border-[1.5px] border-[#FCD34D] bg-[#FFFBEB] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
              <EyeOff className="h-4 w-4 text-[#B45309]" />
              <span>Observation interne (invisible pour le client)</span>
            </div>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[#451A03]">
              {dossier.observationInterne || 'Aucune observation interne enregistrée.'}
            </p>
            {dossier.motifSuspensionInterne ? (
              <p className="mt-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                Motif interne de suspension : {dossier.motifSuspensionInterne}
              </p>
            ) : null}
            {dossier.motifRejet ? (
              <p className="mt-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                Motif de rejet : {dossier.motifRejet}
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border-[1.5px] border-[#5CC0E6] bg-[#E6F5FC] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A4B63]">
              <Eye className="h-4 w-4 text-[#007ACC]" />
              <span>Observation communicable (visible par le client)</span>
            </div>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[#0A4B63]">
              {dossier.observationCommunicable || 'Aucune observation publiée au client à ce stade.'}
            </p>
          </div>
        </div>
      </div>

      <ZeroDocNotice />

      {/* History + Operations & Relances */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chronological history (§4.3) */}
        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs lg:col-span-7">
          <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-5 py-4">
            <h2 className="text-base font-bold text-[#0F172A]">Historique chronologique des traitements</h2>
            <p className="text-xs font-medium text-[#003366]">
              Toutes les étapes internes et publiées sont archivées de manière horodatée (RG06).
            </p>
          </div>
          {history.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[#64748B]">Aucune étape enregistrée.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {history.map((h, idx) => (
                <div key={h.id} className={`px-5 py-4 ${idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-medium text-[#475569] tabular-nums">
                        {formatDateTimeFr(h.dateHeure)}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                      <span className="font-semibold text-[#0F172A]">{h.auteurNom}</span>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        h.publieAuClient ? 'text-[#007ACC]' : 'text-[#B45309]'
                      }`}
                    >
                      {h.publieAuClient ? 'Publié au client' : 'Interne uniquement'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[#0F172A]">
                    {h.ancienStatut
                      ? `${getStatusLabel(h.ancienStatut, db.statuts)} → ${getStatusLabel(h.nouveauStatut, db.statuts)}`
                      : `Statut initial : ${getStatusLabel(h.nouveauStatut, db.statuts)}`}
                  </p>
                  {h.observationInterne ? (
                    <p className="mt-1.5 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-3 py-1.5 text-xs text-[#451A03]">
                      <span className="font-bold text-[#92400E]">Interne :</span> {h.observationInterne}
                    </p>
                  ) : null}
                  {h.publieAuClient && h.observationClient ? (
                    <p className="mt-1.5 rounded-lg border border-[#5CC0E6] bg-[#E6F5FC] px-3 py-1.5 text-xs text-[#0A4B63]">
                      <span className="font-bold text-[#0A4B63]">Client :</span> {h.observationClient}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Operations & Relances column */}
        <div className="space-y-6 lg:col-span-5">
          {/* Scheduled relances */}
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
            <div className="flex items-center justify-between border-b-[1.5px] border-[#FECACA] bg-[#FEF2F2] px-5 py-4">
              <h2 className="text-base font-bold text-[#991B1B]">Relances planifiées</h2>
              <span className="font-mono text-xs font-bold text-[#991B1B] tabular-nums">{relances.length}</span>
            </div>
            {relances.length === 0 ? (
              <p className="px-5 py-6 text-xs text-[#64748B]">Aucune relance programmée pour ce dossier.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {relances.map((r) => {
                  const late = r.statut === 'A_FAIRE' && isOverdue(r.datePrevue);
                  return (
                    <div key={r.id} className={`px-5 py-3 text-sm ${late ? 'bg-[#FEF2F2]/60' : 'bg-white'}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{r.typeAction}</span>
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            r.statut === 'EFFECTUEE'
                              ? 'text-[#047857]'
                              : late
                                ? 'text-[#DC2626]'
                                : 'text-[#003366]'
                          }`}
                        >
                          {formatDateFr(r.datePrevue)} · {r.statut === 'EFFECTUEE' ? 'Effectuée' : late ? 'En retard' : 'À faire'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#334155]">{r.objet}</p>
                      {r.resultat ? <p className="mt-1 text-xs font-semibold text-[#047857]">Résultat : {r.resultat}</p> : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Follow-up operations */}
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
            <div className="flex items-center justify-between border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-5 py-4">
              <h2 className="text-base font-bold text-[#0A4B63]">Opérations de suivi</h2>
              <span className="font-mono text-xs font-bold text-[#0A4B63] tabular-nums">{operations.length}</span>
            </div>
            {operations.length === 0 ? (
              <p className="px-5 py-6 text-xs text-[#64748B]">Aucune intervention saisie sur ce dossier.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {operations.map((op, idx) => (
                  <div key={op.id} className={`px-5 py-3.5 text-xs ${idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-bold text-[#0F172A]">{op.typeIntervention}</span>
                      <span className="font-mono font-medium text-[#475569] tabular-nums">{formatDateFr(op.date)}</span>
                    </div>
                    <p className="mt-1 text-[#334155]">{op.description}</p>
                    {op.resultat ? <p className="mt-1 font-semibold text-[#047857]">Résultat : {op.resultat}</p> : null}
                    {op.prochaineAction ? (
                      <p className="mt-1 font-medium text-[#003366]">
                        Suite prévue : {op.prochaineAction}
                        {op.dateProchaineAction ? ` (${formatDateFr(op.dateProchaineAction)})` : ''}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status Update Modal */}
      <Modal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={`Mettre à jour le statut — ${dossier.reference}`}
        subtitle="Tout changement est historisé. Seules les observations validées sont visibles par le client."
        footer={
          <>
            <button type="button" onClick={() => setStatusModalOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="status-form" className={btnPrimary}>
              Valider la mise à jour
            </button>
          </>
        }
      >
        <form id="status-form" onSubmit={submitStatus} className="space-y-4">
          {statusError ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {statusError}
            </div>
          ) : null}

          <div>
            <FieldLabel htmlFor="st-next" required>Nouveau statut</FieldLabel>
            <select
              id="st-next"
              value={nextStatut}
              onChange={(e) => setNextStatut(e.target.value as DossierStatusCode)}
              className={inputClass}
            >
              {db.statuts
                .filter((s) => s.active || s.code === dossier.statut)
                .map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label} — {s.description}
                  </option>
                ))}
            </select>
          </div>

          {isReopening ? (
            <label className="flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              <input
                type="checkbox"
                checked={autorisationReouverture}
                onChange={(e) => setAutorisationReouverture(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#D97706]"
              />
              <span>
                <strong>Autorisation de réouverture (RG13) :</strong> Je confirme disposer de l’autorisation nécessaire pour réouvrir ce dossier précédemment clôturé.
              </span>
            </label>
          ) : null}

          {nextStatut === 'REJETE' ? (
            <div>
              <FieldLabel htmlFor="st-motif-rejet" required>Motif de rejet (RG14)</FieldLabel>
              <textarea
                id="st-motif-rejet"
                rows={2}
                required
                value={motifRejet}
                onChange={(e) => setMotifRejet(e.target.value)}
                placeholder="Précisez la raison du rejet du dossier…"
                className={inputClass}
              />
            </div>
          ) : null}

          {nextStatut === 'SUSPENDU' ? (
            <div>
              <FieldLabel htmlFor="st-motif-susp" required hint="Non communiqué au client">
                Motif interne de suspension (RG15)
              </FieldLabel>
              <textarea
                id="st-motif-susp"
                rows={2}
                required
                value={motifSuspension}
                onChange={(e) => setMotifSuspension(e.target.value)}
                placeholder="Indiquez le motif interne justifiant la suspension temporaire…"
                className={inputClass}
              />
            </div>
          ) : null}

          <div className="rounded-xl border-[1.5px] border-[#FCD34D] bg-[#FFFBEB] p-3.5">
            <FieldLabel htmlFor="st-obs-int" hint="Invisible pour le client (RG08)">
              Observation interne (agence uniquement)
            </FieldLabel>
            <textarea
              id="st-obs-int"
              rows={2}
              value={obsInterne}
              onChange={(e) => setObsInterne(e.target.value)}
              placeholder="Note de suivi interne à l’agence…"
              className="w-full rounded-lg border-[1.5px] border-[#F59E0B] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#92400E]/70 shadow-2xs transition-all focus:border-[#B45309] focus:outline-none focus:ring-3 focus:ring-[#F59E0B]/25"
            />
          </div>

          <div className="rounded-xl border-[1.5px] border-[#5CC0E6] bg-[#E6F5FC] p-3.5 space-y-3">
            <label className="flex items-center gap-2 text-sm font-bold text-[#0A4B63] cursor-pointer">
              <input
                type="checkbox"
                checked={publieAuClient}
                onChange={(e) => setPublieAuClient(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <span>Publier cette étape sur le portail client (et envoyer une notification email)</span>
            </label>
            {publieAuClient ? (
              <div>
                <FieldLabel htmlFor="st-obs-cli" hint="Visible par le client">
                  Observation destinée au client
                </FieldLabel>
                <textarea
                  id="st-obs-cli"
                  rows={2}
                  value={obsClient}
                  onChange={(e) => setObsClient(e.target.value)}
                  placeholder="Message synthétique validé pour publication au client…"
                  className="w-full rounded-lg border-[1.5px] border-[#149ED3] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#007ACC]/70 shadow-2xs transition-all focus:border-[#007ACC] focus:outline-none focus:ring-3 focus:ring-[#149ED3]/25"
                />
              </div>
            ) : null}
          </div>
        </form>
      </Modal>

      {/* Edit Metadata Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Modifier les informations — ${dossier.reference}`}
        footer={
          <>
            <button type="button" onClick={() => setEditModalOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="edit-dossier-form" className={btnPrimary}>
              Enregistrer
            </button>
          </>
        }
      >
        <form id="edit-dossier-form" onSubmit={submitEdit} className="space-y-4">
          <div>
            <FieldLabel required>Objet du dossier</FieldLabel>
            <input required value={editObjet} onChange={(e) => setEditObjet(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Référence externe client</FieldLabel>
              <input value={editRefExt} onChange={(e) => setEditRefExt(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel>Nature du dossier</FieldLabel>
              <select value={editNature} onChange={(e) => setEditNature(e.target.value)} className={inputClass}>
                {DOSSIER_NATURES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Date de réception</FieldLabel>
              <input type="date" value={editDateRec} onChange={(e) => setEditDateRec(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel>Priorité</FieldLabel>
              <select value={editPrio} onChange={(e) => setEditPrio(e.target.value as DossierPriority)} className={inputClass}>
                <option value="Faible">Faible</option>
                <option value="Normale">Normale</option>
                <option value="Élevée">Élevée</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel hint="Interne agence">Observation interne</FieldLabel>
            <textarea rows={2} value={editObsInt} onChange={(e) => setEditObsInt(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel hint="Visible client">Observation communicable</FieldLabel>
            <textarea rows={2} value={editObsCom} onChange={(e) => setEditObsCom(e.target.value)} className={inputClass} />
          </div>
        </form>
      </Modal>

      {/* Add Operation Modal */}
      <Modal
        open={opModalOpen}
        onClose={() => setOpModalOpen(false)}
        title="Enregistrer une intervention de suivi"
        subtitle={dossier.reference}
        footer={
          <>
            <button type="button" onClick={() => setOpModalOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="op-form" className={btnPrimary}>
              Enregistrer l’intervention
            </button>
          </>
        }
      >
        <form id="op-form" onSubmit={submitOp} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel required>Type d’intervention</FieldLabel>
              <select value={opType} onChange={(e) => setOpType(e.target.value as TypeIntervention)} className={inputClass}>
                {INTERVENTION_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Date</FieldLabel>
              <input type="date" required value={opDate} onChange={(e) => setOpDate(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <FieldLabel required>Description synthétique</FieldLabel>
            <textarea required rows={3} value={opDesc} onChange={(e) => setOpDesc(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel>Résultat</FieldLabel>
            <input value={opRes} onChange={(e) => setOpRes(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Prochaine action prévue</FieldLabel>
              <input value={opNext} onChange={(e) => setOpNext(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel>Date de prochaine action</FieldLabel>
              <input type="date" value={opNextDate} onChange={(e) => setOpNextDate(e.target.value)} className={inputClass} />
            </div>
          </div>
          {opNextDate ? (
            <label className="flex items-center gap-2 text-xs text-[#334155]">
              <input type="checkbox" checked={opCreateRel} onChange={(e) => setOpCreateRel(e.target.checked)} className="h-4 w-4 rounded" />
              <span>Ajouter automatiquement cette échéance dans le tableau des relances</span>
            </label>
          ) : null}
          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <input type="checkbox" checked={opPublier} onChange={(e) => setOpPublier(e.target.checked)} className="h-4 w-4 rounded" />
            <span>Publier une synthèse de cette intervention sur le portail client</span>
          </label>
        </form>
      </Modal>

      {/* Add Relance Modal */}
      <Modal
        open={relModalOpen}
        onClose={() => setRelModalOpen(false)}
        title="Programmer une relance"
        subtitle={dossier.reference}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setRelModalOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="rel-form" className={btnPrimary}>
              Programmer
            </button>
          </>
        }
      >
        <form id="rel-form" onSubmit={submitRel} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel required>Date prévue</FieldLabel>
              <input type="date" required value={relDate} onChange={(e) => setRelDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <FieldLabel required>Type d’action</FieldLabel>
              <select value={relType} onChange={(e) => setRelType(e.target.value as TypeIntervention)} className={inputClass}>
                {INTERVENTION_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel required>Objet de la relance</FieldLabel>
            <textarea required rows={3} value={relObjet} onChange={(e) => setRelObjet(e.target.value)} placeholder="Action précise à effectuer…" className={inputClass} />
          </div>
        </form>
      </Modal>
    </div>
  );
};
