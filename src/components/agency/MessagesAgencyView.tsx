import React, { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MessageStatut } from '../../types';
import { formatDateTimeFr } from '../../utils/format';
import { EmptyState, PageHeader, btnPrimary, btnSecondary, inputClass } from '../ui/Primitives';

export const MessagesAgencyView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db, replyToMessage } = useApp();
  const [filter, setFilter] = useState<'ALL' | MessageStatut>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [cloturer, setCloturer] = useState(false);

  const dossierMap = useMemo(() => new Map((db?.dossiers ?? []).map((d) => [d.id, d])), [db]);
  const clientMap = useMemo(() => new Map((db?.clients ?? []).map((c) => [c.id, c])), [db]);

  const filtered = useMemo(() => {
    if (!db) return [];
    return db.messages
      .filter((m) => (filter === 'ALL' ? true : m.statut === filter))
      .sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime());
  }, [db, filter]);

  if (!db) return null;

  const selected =
    (selectedId ? filtered.find((m) => m.id === selectedId) : null) ?? filtered[0] ?? null;

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    const res = replyToMessage(selected.id, replyText, cloturer);
    if (res.ok) {
      setReplyText('');
      setCloturer(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des demandes clients"
        subtitle="Échanges exclusivement textuels liés aux dossiers (aucune pièce jointe autorisée — RG18)."
      />

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-[1.5px] border-[#CBD5E1] bg-[#E2E8F0]/70 p-1.5 w-fit">
        {(
          [
            { key: 'ALL', label: 'Toutes' },
            { key: 'EN_ATTENTE', label: 'En attente de réponse' },
            { key: 'REPONDU', label: 'Répondues' },
            { key: 'CLOTURE', label: 'Clôturées' },
          ] as Array<{ key: 'ALL' | MessageStatut; label: string }>
        ).map((tab) => {
          const isActive = filter === tab.key;
          const activeClass =
            tab.key === 'EN_ATTENTE'
              ? 'bg-[#D97706] text-white shadow-xs'
              : tab.key === 'REPONDU'
                ? 'bg-[#059669] text-white shadow-xs'
                : 'bg-[#003366] text-white shadow-xs';
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive ? activeClass : 'text-[#334155] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucune demande client"
          description="Aucun échange textuel ne correspond à ce filtre."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border-[1.5px] border-[#CBD5E1] bg-white shadow-xs lg:col-span-5">
            <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[#003366]">
                Demandes clients ({filtered.length})
              </p>
            </div>
            {filtered.map((msg) => {
              const dos = dossierMap.get(msg.dossierId);
              const client = clientMap.get(msg.clientId);
              const active = selected?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`block w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D6E6F5] ring-1 ring-inset ring-[#149ED3]'
                      : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#003366]">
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
                        ? 'En attente'
                        : msg.statut === 'REPONDU'
                          ? 'Répondu'
                          : 'Clôturé'}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-[#0F172A]">{msg.sujet}</p>
                  <p className="mt-0.5 text-xs font-medium text-[#475569]">
                    {client?.nomRaisonSociale ?? '—'} ·{' '}
                    <span className="font-mono tabular-nums">{formatDateTimeFr(msg.dateCreation)}</span>
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border-[1.5px] border-[#8AA6C4] bg-white shadow-xs lg:col-span-7">
            {selected ? (
              <>
                <div className="border-b-[1.5px] border-[#B6CCE0] bg-[#EBF3FA] px-5 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base font-bold text-[#0F172A]">{selected.sujet}</h2>
                    <button
                      type="button"
                      onClick={() => onOpenDossier(selected.dossierId)}
                      className="rounded-lg border-[1.5px] border-[#8AA6C4] bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#003366] hover:bg-[#D6E6F5] cursor-pointer whitespace-nowrap"
                    >
                      Ouvrir {dossierMap.get(selected.dossierId)?.reference ?? ''}
                    </button>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#003366]">
                    Client : {clientMap.get(selected.clientId)?.nomRaisonSociale ?? '—'} · Échange textuel uniquement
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
                            ? 'border-[#8AA6C4] bg-[#EBF3FA] sm:ml-6'
                            : 'border-[#5CC0E6] bg-[#E6F5FC] sm:mr-6'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className={`font-bold ${isAgency ? 'text-[#003366]' : 'text-[#0A4B63]'}`}>
                            {rep.auteurNom}{' '}
                            <span className="font-semibold opacity-80">
                              ({isAgency ? 'Agence' : 'Client'})
                            </span>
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
                      placeholder="Rédigez votre réponse textuelle au client (aucun fichier joint)…"
                      className={inputClass}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cloturer}
                          onChange={(e) => setCloturer(e.target.checked)}
                          className="h-4 w-4 rounded"
                        />
                        <span>Clôturer l’échange après envoi</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReplyText('')}
                          className={btnSecondary}
                        >
                          Effacer
                        </button>
                        <button type="submit" className={btnPrimary}>
                          <Send className="h-3.5 w-3.5" />
                          <span>Envoyer la réponse</span>
                        </button>
                      </div>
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
    </div>
  );
};
