import React, { useMemo } from 'react';
import { BellRing, CheckCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeFr } from '../../utils/format';
import { EmptyState, PageHeader, btnClientPrimary } from '../ui/Primitives';

export const ClientNotificationsView: React.FC<{ onOpenDossier: (dossierId: string) => void }> = ({
  onOpenDossier,
}) => {
  const { db, currentUser, markNotificationRead, markAllNotificationsRead } = useApp();

  const items = useMemo(() => {
    if (!db || !currentUser) return [];
    return db.notifications
      .filter((n) => n.destinataireUserId === currentUser.id)
      .sort((a, b) => new Date(b.dateHeure).getTime() - new Date(a.dateHeure).getTime());
  }, [db, currentUser]);

  const unreadCount = items.filter((n) => !n.lue).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Centre de notifications"
        subtitle="Alertes liées à vos dossiers (création, évolution de statut, publication d’étapes et réponses)."
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={markAllNotificationsRead} className={btnClientPrimary}>
              <CheckCheck className="h-4 w-4" />
              <span>Tout marquer comme lu ({unreadCount})</span>
            </button>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="Aucune notification"
          description="Vous serez alerté ici dès qu’un événement important concernera l’un de vos dossiers."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col gap-3 rounded-xl border-[1.5px] px-5 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                n.lue
                  ? 'border-[#CBD5E1] bg-white'
                  : 'border-[#FCD34D] bg-[#FFFBEB] shadow-xs'
              }`}
            >
              <div className="flex min-w-0 items-start gap-3">
                {!n.lue ? (
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D97706] text-white">
                    <BellRing className="h-4 w-4" aria-hidden="true" />
                  </span>
                ) : null}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`text-sm font-bold ${n.lue ? 'text-[#334155]' : 'text-[#78350F]'}`}>
                      {n.titre}
                    </span>
                    {!n.lue ? (
                      <span className="font-bold uppercase tracking-wide text-[#B45309]">· Non lue</span>
                    ) : (
                      <span className="font-medium text-[#64748B]">· Lue</span>
                    )}
                  </div>
                  <p className={`mt-1 text-sm ${n.lue ? 'text-[#475569]' : 'font-medium text-[#451A03]'}`}>
                    {n.resumeEmail}
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] font-medium text-[#475569] tabular-nums">
                    {formatDateTimeFr(n.dateHeure)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.dossierId ? (
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      onOpenDossier(n.dossierId!);
                    }}
                    className="rounded-lg border-[1.5px] border-[#5CC0E6] bg-[#E6F5FC] px-3 py-1.5 text-xs font-bold text-[#0A4B63] hover:bg-[#D4EFFA] whitespace-nowrap cursor-pointer"
                  >
                    Consulter le dossier
                  </button>
                ) : null}
                {!n.lue ? (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="rounded-lg border-[1.5px] border-[#F59E0B] bg-white px-3 py-1.5 text-xs font-bold text-[#B45309] hover:bg-[#FEF3C7] whitespace-nowrap cursor-pointer"
                  >
                    Marquer lu
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
