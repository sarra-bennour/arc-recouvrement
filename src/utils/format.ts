import type { DossierPriority, DossierStatusCode, StatusConfig } from '../types';

export function formatDateFr(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeFr(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function daysBetween(startIso: string, endIso: string = new Date().toISOString()): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function hoursBetween(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round(((end - start) / (1000 * 60 * 60)) * 10) / 10);
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  return iso.slice(0, 10);
}

export function isToday(dateStr: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return dateStr.slice(0, 10) === today;
}

export function isOverdue(dateStr: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return dateStr.slice(0, 10) < today;
}

export function getStatusLabel(code: DossierStatusCode, statuts: StatusConfig[]): string {
  return statuts.find((s) => s.code === code)?.label ?? code;
}

/**
 * Clean unboxed inline text semantic color classes (Zero-Pill Discipline).
 */
export function getStatusTextClass(code: DossierStatusCode): string {
  switch (code) {
    case 'NOUVEAU':
      return 'text-[#003366] font-semibold';
    case 'EN_VERIFICATION':
    case 'EN_TRAITEMENT':
    case 'EN_NEGOCIATION':
      return 'text-[#007ACC] font-medium';
    case 'EN_ATTENTE':
    case 'EN_ATTENTE_REGLEMENT':
      return 'text-[#B45309] font-medium';
    case 'PARTIELLEMENT_TRAITE':
      return 'text-[#475569] font-medium';
    case 'TRAITE':
    case 'CLOTURE':
      return 'text-[#047857] font-medium';
    case 'REJETE':
    case 'SUSPENDU':
      return 'text-[#B91C1C] font-medium';
    default:
      return 'text-[#334155] font-medium';
  }
}

export function getStatusHexColor(code: DossierStatusCode): string {
  switch (code) {
    case 'NOUVEAU':
      return '#003366';
    case 'EN_VERIFICATION':
      return '#005599';
    case 'EN_TRAITEMENT':
      return '#007ACC';
    case 'EN_NEGOCIATION':
      return '#149ED3';
    case 'EN_ATTENTE':
      return '#D97706';
    case 'EN_ATTENTE_REGLEMENT':
      return '#B45309';
    case 'PARTIELLEMENT_TRAITE':
      return '#64748B';
    case 'TRAITE':
      return '#10B981';
    case 'CLOTURE':
      return '#047857';
    case 'REJETE':
      return '#DC2626';
    case 'SUSPENDU':
      return '#991B1B';
    default:
      return '#475569';
  }
}

export function getPriorityTextClass(priority: DossierPriority): string {
  switch (priority) {
    case 'Urgente':
      return 'text-[#B91C1C] font-semibold';
    case 'Élevée':
      return 'text-[#B45309] font-semibold';
    case 'Normale':
      return 'text-[#334155] font-medium';
    case 'Faible':
      return 'text-[#64748B] font-normal';
  }
}

export function formatClientRef(nextIndex: number): string {
  const year = new Date().getFullYear();
  return `CLI-${year}-${String(nextIndex).padStart(3, '0')}`;
}

export function formatDossierRef(nextIndex: number): string {
  const year = new Date().getFullYear();
  return `DOS-${year}-${String(nextIndex).padStart(4, '0')}`;
}
