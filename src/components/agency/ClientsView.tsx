import React, { useMemo, useState } from 'react';
import { Plus, Search, UserCheck, UserX } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Client, ClientStatus, ClientType } from '../../types';
import { formatDateFr } from '../../utils/format';
import {
  EmptyState,
  FieldLabel,
  Modal,
  PageHeader,
  StatusText,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

export const ClientsView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db, createClient, updateClient, createPortalAccountForClient, toggleUserActive } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ClientStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ClientType>('ALL');

  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [generatedCreds, setGeneratedCreds] = useState<{ email: string; password: string } | null>(null);

  // Create form state
  const [formType, setFormType] = useState<ClientType>('Personne morale');
  const [formNom, setFormNom] = useState('');
  const [formCin, setFormCin] = useState('');
  const [formAdresse, setFormAdresse] = useState('');
  const [formTel, setFormTel] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formStatut, setFormStatut] = useState<ClientStatus>('Actif');
  const [formObs, setFormObs] = useState('');
  const [formCreateAccount, setFormCreateAccount] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit form state
  const [editDraft, setEditDraft] = useState<Partial<Client>>({});

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.clients.filter((c) => {
      if (statusFilter !== 'ALL' && c.statut !== statusFilter) return false;
      if (typeFilter !== 'ALL' && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.reference.toLowerCase().includes(q) ||
        c.nomRaisonSociale.toLowerCase().includes(q) ||
        c.cinMatriculeFiscal.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.telephone.toLowerCase().includes(q)
      );
    });
  }, [db, search, statusFilter, typeFilter]);

  if (!db) return null;

  const selectedClient = selectedClientId ? db.clients.find((c) => c.id === selectedClientId) ?? null : null;
  const selectedClientDossiers = selectedClient
    ? db.dossiers.filter((d) => d.clientId === selectedClient.id)
    : [];
  const selectedClientAccount = selectedClient
    ? db.users.find((u) => u.clientId === selectedClient.id && u.role === 'CLIENT') ?? null
    : null;
  const selectedClientMessages = selectedClient
    ? db.messages.filter((m) => m.clientId === selectedClient.id)
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await createClient({
      type: formType,
      nomRaisonSociale: formNom,
      cinMatriculeFiscal: formCin,
      adresse: formAdresse,
      telephone: formTel,
      email: formEmail,
      statut: formStatut,
      observationsInternes: formObs,
      creerComptePortail: formCreateAccount,
    });
    if (!res.ok) {
      setFormError(res.error || 'Erreur lors de la création.');
      return;
    }
    if (res.tempPassword && res.client) {
      setGeneratedCreds({ email: res.client.email, password: res.tempPassword });
    }
    setCreateOpen(false);
    setFormNom('');
    setFormCin('');
    setFormAdresse('');
    setFormTel('');
    setFormEmail('');
    setFormObs('');
    setFormStatut('Actif');
    if (res.client) setSelectedClientId(res.client.id);
  };

  const openEdit = (client: Client) => {
    setEditDraft({
      type: client.type,
      nomRaisonSociale: client.nomRaisonSociale,
      cinMatriculeFiscal: client.cinMatriculeFiscal,
      adresse: client.adresse,
      telephone: client.telephone,
      email: client.email,
      statut: client.statut,
      observationsInternes: client.observationsInternes,
    });
    setEditMode(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    updateClient(selectedClient.id, editDraft);
    setEditMode(false);
  };

  const handleCreatePortalForExisting = async (client: Client) => {
    const res = await createPortalAccountForClient(client.id, client.email, client.nomRaisonSociale);
    if (res.ok && res.tempPassword) {
      setGeneratedCreds({ email: client.email, password: res.tempPassword });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des clients"
        subtitle="Référentiel des clients, dossiers associés et gestion des accès au portail."
        actions={
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimary}>
            <Plus className="h-4 w-4" />
            <span>Nouveau client</span>
          </button>
        }
      />

      {/* Search & filters */}
      <div className="flex flex-col gap-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#003366]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par référence, nom, CIN/MF, téléphone ou email…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ClientStatus)}
          className={`${inputClass} sm:w-44`}
          aria-label="Filtrer par statut client"
        >
          <option value="ALL">Tous statuts</option>
          <option value="Actif">Actif</option>
          <option value="Suspendu">Suspendu</option>
          <option value="Archivé">Archivé</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ClientType)}
          className={`${inputClass} sm:w-52`}
          aria-label="Filtrer par type de client"
        >
          <option value="ALL">Tous types</option>
          <option value="Personne morale">Personne morale</option>
          <option value="Personne physique">Personne physique</option>
        </select>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={selectedClient ? 'lg:col-span-7' : 'lg:col-span-12'}>
          {filtered.length === 0 ? (
            <EmptyState
              title="Aucun client trouvé"
              description="Aucun client ne correspond à vos critères de recherche actuels."
              action={
                <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimary}>
                  Créer un client
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="table-head-agency text-xs font-bold">
                    <th className="px-4 py-3.5">Référence</th>
                    <th className="px-4 py-3.5">Nom / Raison sociale</th>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Statut</th>
                    <th className="px-4 py-3.5 text-right">Dossiers</th>
                    <th className="px-4 py-3.5">Portail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filtered.map((client) => {
                    const count = db.dossiers.filter((d) => d.clientId === client.id).length;
                    const acc = db.users.find((u) => u.clientId === client.id && u.role === 'CLIENT');
                    const isSelected = selectedClientId === client.id;
                    return (
                      <tr
                        key={client.id}
                        onClick={() => {
                          setSelectedClientId(client.id);
                          setEditMode(false);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#D6E6F5]' : 'even:bg-[#F8FAFC] hover:bg-[#EBF3FA]'
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-xs font-bold text-[#007ACC] tabular-nums whitespace-nowrap">
                          {client.reference}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{client.nomRaisonSociale}</div>
                          <div className="text-xs text-[#475569]">{client.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#334155] whitespace-nowrap">{client.type}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-bold ${
                              client.statut === 'Actif'
                                ? 'text-[#047857]'
                                : client.statut === 'Suspendu'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#475569]'
                            }`}
                          >
                            {client.statut}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-[#003366]">
                          {count}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                          {acc ? (
                            <span className={acc.actif ? 'text-[#047857]' : 'text-[#B91C1C]'}>
                              {acc.actif ? 'Activé' : 'Suspendu'}
                            </span>
                          ) : (
                            <span className="text-[#64748B]">Aucun compte</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Client detail side panel */}
        {selectedClient ? (
          <div className="rounded-xl border-[1.5px] border-[#8AA6C4] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-[#B6CCE0] pb-4">
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-[#007ACC]">{selectedClient.reference}</p>
                <h2 className="mt-0.5 text-lg font-bold text-[#0F172A]">{selectedClient.nomRaisonSociale}</h2>
                <p className="mt-0.5 text-xs font-medium text-[#475569]">
                  {selectedClient.type} · Créé le {formatDateFr(selectedClient.dateCreation)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!editMode ? (
                  <button type="button" onClick={() => openEdit(selectedClient)} className={btnSecondary}>
                    Modifier
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSelectedClientId(null)}
                  className="text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
                >
                  Fermer
                </button>
              </div>
            </div>

            {editMode ? (
              <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
                <div>
                  <FieldLabel required>Nom / Raison sociale</FieldLabel>
                  <input
                    required
                    value={editDraft.nomRaisonSociale ?? ''}
                    onChange={(e) => setEditDraft((p) => ({ ...p, nomRaisonSociale: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>Type</FieldLabel>
                    <select
                      value={editDraft.type ?? 'Personne morale'}
                      onChange={(e) => setEditDraft((p) => ({ ...p, type: e.target.value as ClientType }))}
                      className={inputClass}
                    >
                      <option value="Personne morale">Personne morale</option>
                      <option value="Personne physique">Personne physique</option>
                    </select>
                  </div>
                  <div>
                    <FieldLabel>Statut</FieldLabel>
                    <select
                      value={editDraft.statut ?? 'Actif'}
                      onChange={(e) => setEditDraft((p) => ({ ...p, statut: e.target.value as ClientStatus }))}
                      className={inputClass}
                    >
                      <option value="Actif">Actif</option>
                      <option value="Suspendu">Suspendu</option>
                      <option value="Archivé">Archivé</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>CIN / Matricule fiscal</FieldLabel>
                    <input
                      value={editDraft.cinMatriculeFiscal ?? ''}
                      onChange={(e) => setEditDraft((p) => ({ ...p, cinMatriculeFiscal: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <FieldLabel>Téléphone</FieldLabel>
                    <input
                      value={editDraft.telephone ?? ''}
                      onChange={(e) => setEditDraft((p) => ({ ...p, telephone: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel required>Email</FieldLabel>
                  <input
                    type="email"
                    required
                    value={editDraft.email ?? ''}
                    onChange={(e) => setEditDraft((p) => ({ ...p, email: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel>Adresse</FieldLabel>
                  <input
                    value={editDraft.adresse ?? ''}
                    onChange={(e) => setEditDraft((p) => ({ ...p, adresse: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel hint="Interne agence">Observations internes</FieldLabel>
                  <textarea
                    rows={3}
                    value={editDraft.observationsInternes ?? ''}
                    onChange={(e) => setEditDraft((p) => ({ ...p, observationsInternes: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setEditMode(false)} className={btnSecondary}>
                    Annuler
                  </button>
                  <button type="submit" className={btnPrimary}>
                    Enregistrer
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-5 text-sm">
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="display-field">
                    <dt className="font-semibold text-[#475569]">CIN / Matricule fiscal</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[#0F172A]">{selectedClient.cinMatriculeFiscal || '—'}</dd>
                  </div>
                  <div className="display-field">
                    <dt className="font-semibold text-[#475569]">Statut</dt>
                    <dd
                      className={`mt-0.5 font-bold ${
                        selectedClient.statut === 'Actif'
                          ? 'text-[#047857]'
                          : selectedClient.statut === 'Suspendu'
                            ? 'text-[#B91C1C]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {selectedClient.statut}
                    </dd>
                  </div>
                  <div className="display-field">
                    <dt className="font-semibold text-[#475569]">Téléphone</dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A]">{selectedClient.telephone || '—'}</dd>
                  </div>
                  <div className="display-field">
                    <dt className="font-semibold text-[#475569]">Email</dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A] break-all">{selectedClient.email}</dd>
                  </div>
                  <div className="display-field col-span-2">
                    <dt className="font-semibold text-[#475569]">Adresse</dt>
                    <dd className="mt-0.5 font-medium text-[#0F172A]">{selectedClient.adresse || '—'}</dd>
                  </div>
                </dl>

                <div className="rounded-xl border-[1.5px] border-[#FCD34D] bg-[#FFFBEB] p-3.5">
                  <p className="text-[11px] font-bold text-[#92400E]">Observations internes (confidentiel agence)</p>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-[#451A03]">
                    {selectedClient.observationsInternes || 'Aucune note interne.'}
                  </p>
                </div>

                {/* Portal access */}
                <div className="border-t border-[#E2E8F0] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#0F172A]">Compte d’accès au portail</h3>
                      {selectedClientAccount ? (
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {selectedClientAccount.identifiant} ·{' '}
                          <span className={selectedClientAccount.actif ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                            {selectedClientAccount.actif ? 'Actif' : 'Suspendu'}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-[#64748B]">Aucun identifiant portail créé.</p>
                      )}
                    </div>
                    {selectedClientAccount ? (
                      <button
                        type="button"
                        onClick={() => toggleUserActive(selectedClientAccount.id)}
                        className={btnSecondary}
                      >
                        {selectedClientAccount.actif ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            <span>Désactiver</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Réactiver</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCreatePortalForExisting(selectedClient)}
                        className={btnPrimary}
                      >
                        Créer un accès
                      </button>
                    )}
                  </div>
                </div>

                {/* Associated dossiers */}
                <div className="border-t border-[#E2E8F0] pt-4">
                  <h3 className="text-xs font-semibold text-[#0F172A] tabular-nums">
                    Dossiers associés ({selectedClientDossiers.length})
                  </h3>
                  {selectedClientDossiers.length === 0 ? (
                    <p className="mt-2 text-xs text-[#64748B]">Aucun dossier rattaché pour le moment.</p>
                  ) : (
                    <div className="mt-2 divide-y divide-[#F1F5F9]">
                      {selectedClientDossiers.map((dos) => (
                        <button
                          key={dos.id}
                          type="button"
                          onClick={() => onOpenDossier(dos.id)}
                          className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[#F8FAFC]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-xs font-semibold text-[#003366]">{dos.reference}</span>
                            <p className="truncate text-xs text-[#0F172A]">{dos.objet}</p>
                          </div>
                          <StatusText code={dos.statut} statuts={db.statuts} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Relationship history (messages) */}
                <div className="border-t border-[#E2E8F0] pt-4">
                  <h3 className="text-xs font-semibold text-[#0F172A] tabular-nums">
                    Échanges récents ({selectedClientMessages.length})
                  </h3>
                  {selectedClientMessages.length === 0 ? (
                    <p className="mt-2 text-xs text-[#64748B]">Aucun échange enregistré avec ce client.</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {selectedClientMessages.map((msg) => (
                        <div key={msg.id} className="text-xs">
                          <span className="font-medium text-[#0F172A]">{msg.sujet}</span>
                          <span className="ml-2 text-[#64748B] tabular-nums">{formatDateFr(msg.dateCreation)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Create Client Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau client"
        subtitle="Une référence unique (RG01) est générée automatiquement à l’enregistrement."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="create-client-form" className={btnPrimary}>
              Enregistrer le client
            </button>
          </>
        }
      >
        <form id="create-client-form" onSubmit={handleCreate} className="space-y-4">
          {formError ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {formError}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cli-type" required>Type de client</FieldLabel>
              <select
                id="cli-type"
                value={formType}
                onChange={(e) => setFormType(e.target.value as ClientType)}
                className={inputClass}
              >
                <option value="Personne morale">Personne morale</option>
                <option value="Personne physique">Personne physique</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="cli-statut" required>Statut initial</FieldLabel>
              <select
                id="cli-statut"
                value={formStatut}
                onChange={(e) => setFormStatut(e.target.value as ClientStatus)}
                className={inputClass}
              >
                <option value="Actif">Actif</option>
                <option value="Suspendu">Suspendu</option>
                <option value="Archivé">Archivé</option>
              </select>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="cli-nom" required>Nom / Raison sociale</FieldLabel>
            <input
              id="cli-nom"
              required
              value={formNom}
              onChange={(e) => setFormNom(e.target.value)}
              placeholder="Ex. Société Tunisienne de Distribution"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cli-cin">CIN / Matricule fiscal</FieldLabel>
              <input
                id="cli-cin"
                value={formCin}
                onChange={(e) => setFormCin(e.target.value)}
                placeholder="Ex. 1234567/A/M/000"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="cli-tel">Téléphone</FieldLabel>
              <input
                id="cli-tel"
                value={formTel}
                onChange={(e) => setFormTel(e.target.value)}
                placeholder="+216 ..."
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cli-email" required>Adresse email</FieldLabel>
              <input
                id="cli-email"
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="contact@entreprise.tn"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="cli-adresse">Adresse</FieldLabel>
              <input
                id="cli-adresse"
                value={formAdresse}
                onChange={(e) => setFormAdresse(e.target.value)}
                placeholder="Rue, ville, code postal"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="cli-obs" hint="Jamais visible par le client">
              Observations internes
            </FieldLabel>
            <textarea
              id="cli-obs"
              rows={3}
              value={formObs}
              onChange={(e) => setFormObs(e.target.value)}
              placeholder="Informations complémentaires réservées à l’agence…"
              className={inputClass}
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A]">
            <input
              type="checkbox"
              checked={formCreateAccount}
              onChange={(e) => setFormCreateAccount(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#003366]"
            />
            <span>
              <span className="font-medium">Créer immédiatement un compte d’accès au portail client</span>
              <span className="block text-xs text-[#64748B]">
                Un mot de passe temporaire chiffré sera généré afin d’être communiqué au client par un canal sécurisé.
              </span>
            </span>
          </label>
        </form>
      </Modal>

      {/* Generated temporary credentials modal */}
      <Modal
        open={Boolean(generatedCreds)}
        onClose={() => setGeneratedCreds(null)}
        title="Accès portail généré"
        subtitle="Transmettez ces identifiants au client par un canal sécurisé."
        size="md"
        footer={
          <button type="button" onClick={() => setGeneratedCreds(null)} className={btnPrimary}>
            Fermer
          </button>
        }
      >
        {generatedCreds ? (
          <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm">
            <div>
              <p className="text-xs text-[#64748B]">Identifiant</p>
              <p className="font-mono font-medium text-[#0F172A]">{generatedCreds.email}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Mot de passe temporaire</p>
              <p className="font-mono text-base font-semibold text-[#003366]">{generatedCreds.password}</p>
            </div>
            <p className="pt-1 text-xs text-[#64748B]">
              Ce mot de passe est stocké sous forme de condensat SHA-256 salé et ne pourra plus être réaffiché ultérieurement.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
