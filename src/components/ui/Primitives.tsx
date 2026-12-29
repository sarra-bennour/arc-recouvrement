import React, { useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Handshake,
  Info,
  PauseCircle,
  SearchCheck,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type { DossierPriority, DossierStatusCode, StatusConfig } from '../../types';
import { getStatusLabel } from '../../utils/format';

function getStatusVisual(code: DossierStatusCode): {
  textClass: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (code) {
    case 'NOUVEAU':
      return { textClass: 'text-[#003366] font-semibold', Icon: Sparkles };
    case 'EN_VERIFICATION':
      return { textClass: 'text-[#005599] font-semibold', Icon: SearchCheck };
    case 'EN_TRAITEMENT':
      return { textClass: 'text-[#007ACC] font-semibold', Icon: Activity };
    case 'EN_NEGOCIATION':
      return { textClass: 'text-[#149ED3] font-semibold', Icon: Handshake };
    case 'EN_ATTENTE':
      return { textClass: 'text-[#B45309] font-semibold', Icon: Clock };
    case 'EN_ATTENTE_REGLEMENT':
      return { textClass: 'text-[#C2410C] font-semibold', Icon: Timer };
    case 'PARTIELLEMENT_TRAITE':
      return { textClass: 'text-[#475569] font-semibold', Icon: Activity };
    case 'TRAITE':
    case 'CLOTURE':
      return { textClass: 'text-[#047857] font-semibold', Icon: CheckCircle2 };
    case 'REJETE':
      return { textClass: 'text-[#B91C1C] font-semibold', Icon: Ban };
    case 'SUSPENDU':
      return { textClass: 'text-[#9F1239] font-semibold', Icon: PauseCircle };
    default:
      return { textClass: 'text-[#334155] font-semibold', Icon: Info };
  }
}

export const StatusText: React.FC<{ code: DossierStatusCode; statuts: StatusConfig[] }> = ({
  code,
  statuts,
}) => {
  const { textClass, Icon } = getStatusVisual(code);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] ${textClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getStatusLabel(code, statuts)}</span>
    </span>
  );
};

export const PriorityText: React.FC<{ priority: DossierPriority }> = ({ priority }) => {
  const cls =
    priority === 'Urgente'
      ? 'text-[#B91C1C] font-bold'
      : priority === 'Élevée'
        ? 'text-[#C2410C] font-semibold'
        : priority === 'Normale'
          ? 'text-[#005599] font-medium'
          : 'text-[#475569] font-medium';
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[13px] ${cls}`}>
      {priority === 'Urgente' ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
      <span>{priority}</span>
    </span>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-col gap-4 border-b-2 border-[#C5D3E0] pb-5 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="text-2xl font-bold tracking-tight text-[#003366]">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-[#475569]">{subtitle}</p> : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div> : null}
  </div>
);

export const MetricTile: React.FC<{
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'default' | 'accent' | 'warning' | 'danger' | 'success' | 'indigo' | 'teal';
  onClick?: () => void;
}> = ({ label, value, detail, tone = 'default', onClick }) => {
  const toneStyles: Record<
    NonNullable<typeof tone>,
    { box: string; label: string; value: string; detail: string }
  > = {
    default: {
      box: 'bg-white border-[#CBD5E1] hover:border-[#005599]',
      label: 'text-[#475569]',
      value: 'text-[#141C24]',
      detail: 'text-[#475569]',
    },
    accent: {
      box: 'bg-[#EBF3FA] border-[#9BB9D8] hover:border-[#003366]',
      label: 'text-[#003366]',
      value: 'text-[#003366]',
      detail: 'text-[#005599]',
    },
    indigo: {
      box: 'bg-[#E6EFF7] border-[#8FAFCC] hover:border-[#005599]',
      label: 'text-[#002B55]',
      value: 'text-[#004488]',
      detail: 'text-[#003366]',
    },
    teal: {
      box: 'bg-[#ECF7FC] border-[#7CCBE8] hover:border-[#149ED3]',
      label: 'text-[#0A4B63]',
      value: 'text-[#007ACC]',
      detail: 'text-[#0A4B63]',
    },
    warning: {
      box: 'bg-[#FFFBEB] border-[#FCD34D] hover:border-[#D97706]',
      label: 'text-[#92400E]',
      value: 'text-[#B45309]',
      detail: 'text-[#92400E]',
    },
    danger: {
      box: 'bg-[#FEF2F2] border-[#FCA5A5] hover:border-[#DC2626]',
      label: 'text-[#991B1B]',
      value: 'text-[#B91C1C]',
      detail: 'text-[#991B1B]',
    },
    success: {
      box: 'bg-[#ECFDF5] border-[#6EE7B7] hover:border-[#059669]',
      label: 'text-[#065F46]',
      value: 'text-[#047857]',
      detail: 'text-[#065F46]',
    },
  };

  const st = toneStyles[tone];

  const content = (
    <div className="flex h-full flex-col justify-between">
      <span className={`text-xs font-semibold ${st.label}`}>{label}</span>
      <span className={`mt-2 font-mono text-[26px] font-bold leading-none tracking-tight tabular-nums ${st.value}`}>
        {value}
      </span>
      {detail ? <span className={`mt-2 text-xs font-medium ${st.detail}`}>{detail}</span> : null}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full rounded-xl border-[1.5px] p-4 text-left shadow-xs transition-all hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007ACC] ${st.box}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`rounded-xl border-[1.5px] p-4 shadow-xs ${st.box}`}>{content}</div>;
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#8FA6BE] bg-white px-6 py-12 text-center">
    <h3 className="text-base font-bold text-[#003366]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-[#475569]">{description}</p>
    {action ? <div className="mt-5">{action}</div> : null}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'lg', children, footer }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'md' ? 'max-w-lg' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001F3F]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`flex max-h-[90vh] w-full ${widthClass} flex-col rounded-xl border-[1.5px] border-[#8FA6BE] bg-white shadow-2xl overflow-hidden`}>
        <div className="arc-accent-bar shrink-0" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 border-b border-[#B6CCE0] bg-[#EBF3FA] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#003366]">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-[#334155]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B6CCE0] bg-white text-[#003366] transition-colors hover:bg-[#D6E6F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#CBD5E1] bg-[#EEF3F8] px-6 py-3.5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const FieldLabel: React.FC<{
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
}> = ({ htmlFor, children, required, hint }) => (
  <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-semibold text-[#141C24]">
    <span>
      {children}
      {required ? <span className="ml-0.5 font-bold text-[#DC2626]">*</span> : null}
    </span>
    {hint ? <span className="text-[11px] font-medium text-[#475569]">{hint}</span> : null}
  </label>
);

/* Champs de saisie à contraste net : fond bleuté très léger + bordure ardoise-bleue + focus cyan ARC */
export const inputClass =
  'w-full rounded-lg border-[1.5px] border-[#8FA6BE] bg-[#F6F9FC] px-3.5 py-2.5 text-sm font-medium text-[#141C24] placeholder:font-normal placeholder:text-[#64748B] shadow-2xs transition-all hover:border-[#005599] focus:border-[#007ACC] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#00AAFF]/25';

/* Boutons d'action alignés sur l'identité officielle ARC Recouvrement */
export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#00264D] bg-[#003366] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-[#004A8F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007ACC] disabled:opacity-50 disabled:cursor-not-allowed';

export const btnClientPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#0A4B63] bg-[#007ACC] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-[#005599] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AAFF] disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSuccess =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#047857] bg-[#059669] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border-[1.5px] border-[#9BB9D8] bg-[#EBF3FA] px-4 py-2 text-sm font-semibold text-[#003366] whitespace-nowrap shrink-0 transition-colors hover:bg-[#D6E6F5] hover:border-[#007ACC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007ACC] disabled:opacity-50';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 rounded-lg border-[1.5px] border-[#DC2626] bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] disabled:opacity-50';

export const ZeroDocNotice: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div
    className={
      compact
        ? 'flex items-center gap-2 text-xs font-medium text-[#005599]'
        : 'flex items-center gap-2.5 rounded-lg border-[1.5px] border-[#9BD4EB] bg-[#ECF7FC] px-4 py-3 text-xs font-medium text-[#0A4B63]'
    }
  >
    <Info className="h-4 w-4 shrink-0 text-[#007ACC]" aria-hidden="true" />
    <span>
      Principe de minimisation : aucun document, contrat, facture ou pièce jointe n’est déposé, stocké ni transmis dans ce système.
    </span>
  </div>
);
