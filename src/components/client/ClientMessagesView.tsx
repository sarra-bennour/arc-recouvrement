import React, { useMemo, useState } from 'react';
import { Plus, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeFr } from '../../utils/format';
import {
  EmptyState,
  FieldLabel,
  Modal,
  PageHeader,
  btnClientPrimary,
  btnSecondary,
  inputClass,
} from '../ui/Primitives';

export const ClientMessagesView: React.FC<{
  initialDossierId?: string | null;
  onClearInitialDossier?: () => void;
}> = ({ initialDossierId, onClearInitialDossier }) => {
  const { db, currentUser, getAccessibleDossiers, createClientMessage, replyToMessage } = useApp();

  const myDossiers = useMemo(() => getAccessibleDossiers(), [getAccessibleDossiers]);
  const myMessages = useMemo(() => {
    if (!db || !currentUser || !currentUser.clientId) return [];
    return db.messages
      .filter((m) => m.clientId === currentUser.clientId)
      .sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime());
  }, [db, currentUser]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const [newOpen, setNewOpen] = useState(Boolean(initialDossierId));
  const [dossierId, setDossierId] = useState(initialDossierId || myDossiers[0]?.id || '');
  const [sujet, setSujet] = useState('');
  const [contenu, setContenu] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!db) return null;

  const dossierMap = new Map(myDossiers.map((d) => [d.id, d]));
  const selected =
    (selectedId ? myMessages.find((m) => m.id === selectedId) : null) ?? myMessages[0] ?? null;

  const handleOpenNew = () => {
    setDossierId(initialDossierId || myDossiers[0]?.id || '');
    setSujet('');
    setContenu('');
    setFormError(null);
    setNewOpen(true);
  };

  const handleCloseNew = () => {
    setNewOpen(false);
    onClearInitialDossier?.();
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = createClientMessage(dossierId, sujet, contenu);
    if (!res.ok) {
      setFormError(res.error || 'Envoi impossible.');
      return;
    }
    setNewOpen(false);
    setSujet('');
    setContenu('');
    onClearInitialDossier?.();
  };

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    const res = replyToMessage(selected.id, replyText, false);
    if (res.ok) setReplyText('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Espace de communication"
        subtitle="Transmettez vos demandes d’information à l’agence. Échanges exclusivement textuels, sans pièce jointe (RG18)."
        actions={
          <button
            type="button"
            onClick={handleOpenNew}
            disabled={myDossiers.length === 0}
            className={btnClientPrimary}
          >
            <Plus className="h-4 w-4" />
            <span>Nouvelle demande</span>
          </button>
        }
      />

      {myMessages.length === 0 ? (
        <EmptyState
          title="Aucun échange pour le moment"
          description="Posez une question textuelle au responsable de l’agence concernant l’avancement de l’un de vos dossiers."
          action={
            myDossiers.length > 0 ? (
              <button type="button" onClick={handleOpenNew} className={btnClientPrimary}>
                Envoyer ma première demande
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border-[1.5px] border-[#9BD4EB] bg-white shadow-xs lg:col-span-5">
            <div className="border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[#0A4B63]">
                Mes échanges ({myMessages.length})
              </p>
            </div>
            {myMessages.map((msg) => {
              const dos = dossierMap.get(msg.dossierId);
              const active = selected?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`block w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4EFFA] ring-1 ring-inset ring-[#149ED3]'
                      : 'hover:bg-[#E6F5FC]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#007ACC]">
                      {dos?.reference ?? '—'}
                    </span>
                    <span
                      className={`font-bold ${
                        msg.statut === 'EN_ATTENTE'
                          ? 'text-[#B45309]'
                          : msg.statut === 'REPONDU'
                            ? 'text-[#047857]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {msg.statut === 'EN_ATTENTE'
                        ? 'En attente de réponse'
                        : msg.statut === 'REPONDU'
                          ? 'Répondu'
                          : 'Clôturé'}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-[#0F172A]">{msg.sujet}</p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-[#475569] tabular-nums">
                    {formatDateTimeFr(msg.dateCreation)}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border-[1.5px] border-[#5CC0E6] bg-white shadow-xs lg:col-span-7">
            {selected ? (
              <>
                <div className="border-b-[1.5px] border-[#9BD4EB] bg-[#E6F5FC] px-5 py-4">
                  <h2 className="text-base font-bold text-[#0F172A]">{selected.sujet}</h2>
                  <p className="mt-0.5 text-xs font-medium text-[#0A4B63]">
                    Dossier concerné :{' '}
                    <span className="font-mono font-bold text-[#007ACC]">
                      {dossierMap.get(selected.dossierId)?.reference ?? '—'}
                    </span>
                  </p>
                </div>

                <div className="flex-1 space-y-4 bg-[#F8FAFC] px-5 py-5">
                  {selected.reponses.map((rep) => {
                    const isAgency = rep.auteurRole === 'CHEF_AGENCE';
                    return (
                      <div
                        key={rep.id}
                        className={`rounded-xl border-[1.5px] p-4 text-sm shadow-xs ${
                          isAgency
                            ? 'border-[#8AA6C4] bg-[#EBF3FA] sm:mr-6'
                            : 'border-[#5CC0E6] bg-[#E6F5FC] sm:ml-6'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className={`font-bold ${isAgency ? 'text-[#003366]' : 'text-[#0A4B63]'}`}>
                            {isAgency ? 'Agence de recouvrement' : 'Vous'}
                          </span>
                          <span className="font-mono font-medium text-[#475569] tabular-nums">
                            {formatDateTimeFr(rep.dateHeure)}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#0F172A]">
                          {rep.contenu}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {selected.statut !== 'CLOTURE' ? (
                  <form onSubmit={handleReply} className="border-t-[1.5px] border-[#CBD5E1] bg-white p-4 space-y-3">
                    <textarea
                      rows={3}
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Ajouter une précision textuelle (aucun fichier ne peut être joint)…"
                      className={inputClass}
                    />
                    <div className="flex justify-end">
                      <button type="submit" className={btnClientPrimary}>
                        <Send className="h-3.5 w-3.5" />
                        <span>Envoyer</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="border-t-[1.5px] border-[#CBD5E1] bg-[#F1F5F9] px-5 py-3 text-xs font-semibold text-[#475569]">
                    Cet échange est clôturé.
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* New inquiry modal (strictly text-only RG18) */}
      <Modal
        open={newOpen}
        onClose={handleCloseNew}
        title="Nouvelle demande d’information"
        subtitle="Cet espace est strictement limité aux échanges textuels (aucun document ni pièce jointe)."
        size="md"
        footer={
          <>
            <button type="button" onClick={handleCloseNew} className={btnSecondary}>
              Annuler
            </button>
            <button type="submit" form="client-msg-form" className={btnClientPrimary}>
              Envoyer la demande
            </button>
          </>
        }
      >
        <form id="client-msg-form" onSubmit={handleCreate} className="space-y-4">
          {formError ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {formError}
            </div>
          ) : null}
          <div>
            <FieldLabel required>Dossier concerné</FieldLabel>
            <select required value={dossierId} onChange={(e) => setDossierId(e.target.value)} className={inputClass}>
              {myDossiers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.reference} — {d.objet}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Sujet</FieldLabel>
            <input required value={sujet} onChange={(e) => setSujet(e.target.value)} placeholder="Ex. Demande de précision sur la dernière étape" className={inputClass} />
          </div>
          <div>
            <FieldLabel required>Message texte</FieldLabel>
            <textarea required rows={4} value={contenu} onChange={(e) => setContenu(e.target.value)} placeholder="Rédigez votre question…" className={inputClass} />
          </div>
        </form>
      </Modal>
    </div>
  );
};
