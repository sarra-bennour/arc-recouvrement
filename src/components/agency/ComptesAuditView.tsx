import React, { useMemo, useState } from 'react';
import { KeyRound, Plus, Search, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeFr } from '../../utils/format';
import {
  EmptyState,
  FieldLabel,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

export const ComptesAuditView: React.FC = () => {
  const {
    db,
    currentUser,
    createPortalAccountForClient,
    toggleUserActive,
    toggleUserMfa,
    adminResetUserPassword,
  } = useApp();

  const [tab, setTab] = useState<'comptes' | 'audit'>('comptes');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditAction, setAuditAction] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [email, setEmail] = useState('');
  const [nomComplet, setNomComplet] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [tempCreds, setTempCreds] = useState<{ email: string; password: string } | null>(null);

  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const clientsWithoutAccount = useMemo(() => {
    if (!db) return [];
    const used = new Set(db.users.map((u) => u.clientId).filter(Boolean));
    return db.clients.filter((c) => !used.has(c.id));
  }, [db]);

  const filteredLogs = useMemo(() => {
    if (!db) return [];
    const q = auditSearch.trim().toLowerCase();
    return db.auditLogs.filter((log) => {
      if (auditAction !== 'ALL' && log.action !== auditAction) return false;
      if (!q) return true;
      return (
        log.utilisateurNom.toLowerCase().includes(q) ||
        log.cible.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q)
      );
    });
  }, [db, auditSearch, auditAction]);

  const uniqueActions = useMemo(() => {
    if (!db) return [];
    return Array.from(new Set(db.auditLogs.map((l) => l.action))).sort();
  }, [db]);

  if (!db) return null;

  const openCreateModal = () => {
    const first = clientsWithoutAccount[0] ?? db.clients[0];
    setSelectedClientId(first?.id ?? '');
    setEmail(first?.email ?? '');
    setNomComplet(first?.nomRaisonSociale ?? '');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await createPortalAccountForClient(selectedClientId, email, nomComplet);
    if (!res.ok) {
      setFormError(res.error || 'Création impossible.');
      return;
    }
    if (res.tempPassword) setTempCreds({ email, password: res.tempPassword });
    setCreateOpen(false);
  };

  const handleResetPwd = async (userId: string, userEmail: string) => {
    const res = await adminResetUserPassword(userId);
    if (res.ok && res.tempPassword) {
      setTempCreds({ email: userEmail, password: res.tempPassword });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Comptes utilisateurs & journal d’audit"
        subtitle="Gestion des accès au portail, sécurité MFA, suspension/réactivation et traçabilité complète (§2.3, §9.4)."
        actions={
          tab === 'comptes' ? (
            <button type="button" onClick={openCreateModal} className={btnPrimary}>
              <Plus className="h-4 w-4" />
              <span>Créer un accès client</span>
            </button>
          ) : null
        }
      />

      <div className="flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#E2E8F0]/70 p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('comptes')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            tab === 'comptes'
              ? 'bg-[#003366] text-white shadow-xs'
              : 'text-[#334155] hover:bg-white hover:text-[#0F172A]'
          }`}
        >
          Comptes utilisateurs ({db.users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            tab === 'audit'
              ? 'bg-[#003366] text-white shadow-xs'
              : 'text-[#334155] hover:bg-white hover:text-[#0F172A]'
          }`}
        >
          Journal d’audit ({db.auditLogs.length})
        </button>
      </div>

      {tab === 'comptes' ? (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="table-head-agency border-b-[1.5px] border-[#B6CCE0] text-xs font-bold">
                <th className="px-4 py-3.5">Utilisateur</th>
                <th className="px-4 py-3.5">Profil</th>
                <th className="px-4 py-3.5">Client lié</th>
                <th className="px-4 py-3.5">Dernière connexion</th>
                <th className="px-4 py-3.5">Statut / MFA</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {db.users.map((u, idx) => {
                const client = u.clientId ? clientMap.get(u.clientId) : undefined;
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr
                    key={u.id}
                    className={`${idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'} hover:bg-[#EBF3FA] transition-colors`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F172A]">{u.nomComplet}</div>
                      <div className="font-mono text-xs font-medium text-[#003366]">{u.identifiant}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold whitespace-nowrap">
                      <span className={u.role === 'CHEF_AGENCE' ? 'text-[#003366]' : 'text-[#007ACC]'}>
                        {u.role === 'CHEF_AGENCE' ? 'Chef d’agence' : 'Client'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#334155]">
                      {client ? `${client.reference} — ${client.nomRaisonSociale}` : 'Tous (administration)'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDateTimeFr(u.lastLoginAt)}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span className={u.actif ? 'font-bold text-[#047857]' : 'font-bold text-[#DC2626]'}>
                        {u.actif ? 'Actif' : 'Suspendu'}
                      </span>
                      {u.role === 'CHEF_AGENCE' ? (
                        <span className="ml-2 font-semibold text-[#003366]">
                          · MFA {u.mfaActive ? 'activé' : 'désactivé'}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {u.role === 'CHEF_AGENCE' ? (
                          <button
                            type="button"
                            onClick={() => toggleUserMfa(u.id)}
                            className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#8AA6C4] bg-[#EBF3FA] px-2.5 py-1.5 text-xs font-semibold text-[#003366] hover:bg-[#D6E6F5] cursor-pointer"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{u.mfaActive ? 'Désactiver MFA' : 'Activer MFA'}</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleResetPwd(u.id, u.identifiant)}
                          className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#8AA6C4] bg-[#EBF3FA] px-2.5 py-1.5 text-xs font-semibold text-[#003366] hover:bg-[#D6E6F5] cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>Réinit. MDP</span>
                        </button>
                        {!isSelf ? (
                          <button
                            type="button"
                            onClick={() => toggleUserActive(u.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer shadow-xs ${
                              u.actif
                                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                                : 'bg-[#059669] hover:bg-[#047857]'
                            }`}
                          >
                            {u.actif ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                <span>Suspendre</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                <span>Réactiver</span>
                              </>
                            )}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border-[1.5px] border-[#CBD5E1] bg-white p-4 shadow-xs sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#003366]" />
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Rechercher par utilisateur, référence ou détail…"
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={auditAction}
              onChange={(e) => setAuditAction(e.target.value)}
              className={`${inputClass} sm:w-64`}
              aria-label="Filtrer par action"
            >
              <option value="ALL">Toutes les actions</option>
              {uniqueActions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          {filteredLogs.length === 0 ? (
            <EmptyState title="Aucune trace" description="Aucun événement d’audit ne correspond à ce filtre." />
          ) : (
            <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="table-head-agency border-b-[1.5px] border-[#B6CCE0] font-bold">
                    <th className="px-4 py-3.5">Date & heure</th>
                    <th className="px-4 py-3.5">Utilisateur</th>
                    <th className="px-4 py-3.5">Action</th>
                    <th className="px-4 py-3.5">Cible</th>
                    <th className="px-4 py-3.5">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredLogs.map((log, idx) => (
                    <tr
                      key={log.id}
                      className={`${idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'} hover:bg-[#EBF3FA] transition-colors`}
                    >
                      <td className="px-4 py-2.5 font-mono font-medium text-[#475569] tabular-nums whitespace-nowrap">
                        {formatDateTimeFr(log.dateHeure)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="font-semibold text-[#0F172A]">{log.utilisateurNom}</span>
                        <span className="ml-1.5 font-medium text-[#475569]">
                          ({log.role === 'CHEF_AGENCE' ? 'Chef' : log.role === 'CLIENT' ? 'Client' : log.role})
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold whitespace-nowrap">
                        <span
                          className={
                            log.action === 'ECHEC_AUTHENTIFICATION' || log.action === 'ACCES_REFUSE'
                              ? 'text-[#DC2626]'
                              : log.action === 'REOUVERTURE_AUTORISEE'
                                ? 'text-[#B45309]'
                                : 'text-[#003366]'
                          }
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#0F172A] whitespace-nowrap">{log.cible}</td>
                      <td className="px-4 py-2.5 text-[#334155]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create portal account modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Créer un compte d’accès portail client"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="create-acc-form" className={btnPrimary}>
              Créer le compte
            </button>
          </>
        }
      >
        <form id="create-acc-form" onSubmit={handleCreateAccount} className="space-y-4">
          {formError ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {formError}
            </div>
          ) : null}
          <div>
            <FieldLabel required>Client associé</FieldLabel>
            <select
              required
              value={selectedClientId}
              onChange={(e) => {
                const c = db.clients.find((x) => x.id === e.target.value);
                setSelectedClientId(e.target.value);
                if (c) {
                  setEmail(c.email);
                  setNomComplet(c.nomRaisonSociale);
                }
              }}
              className={inputClass}
            >
              {db.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.reference} — {c.nomRaisonSociale}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Identifiant (email)</FieldLabel>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </div>
          <div>
            <FieldLabel required>Nom affiché</FieldLabel>
            <input required value={nomComplet} onChange={(e) => setNomComplet(e.target.value)} className={inputClass} />
          </div>
        </form>
      </Modal>

      {/* Temp password modal */}
      <Modal
        open={Boolean(tempCreds)}
        onClose={() => setTempCreds(null)}
        title="Mot de passe temporaire généré"
        subtitle="Communiquez ces accès par un canal sécurisé. Le mot de passe est haché (SHA-256 salé) et ne sera plus affiché."
        size="md"
        footer={
          <button type="button" onClick={() => setTempCreds(null)} className={btnPrimary}>
            J’ai noté les identifiants
          </button>
        }
      >
        {tempCreds ? (
          <div className="space-y-3 rounded-xl border-[1.5px] border-[#FCD34D] bg-[#FFFBEB] p-4 text-sm">
            <div className="display-field">
              <p className="text-xs font-semibold text-[#475569]">Identifiant</p>
              <p className="mt-0.5 font-mono font-bold text-[#0F172A]">{tempCreds.email}</p>
            </div>
            <div className="display-field">
              <p className="text-xs font-semibold text-[#475569]">Mot de passe temporaire</p>
              <p className="mt-0.5 font-mono text-base font-bold text-[#003366]">{tempCreds.password}</p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
