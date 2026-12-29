import React from 'react';
import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[60] flex w-full max-w-sm flex-col gap-3 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const config =
          toast.type === 'success'
            ? {
                box: 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]',
                iconBox: 'bg-[#059669] text-white',
                close: 'text-[#065F46] hover:bg-[#D1FAE5]',
                Icon: CheckCircle2,
              }
            : toast.type === 'error'
              ? {
                  box: 'border-[#DC2626] bg-[#FEF2F2] text-[#7F1D1D]',
                  iconBox: 'bg-[#DC2626] text-white',
                  close: 'text-[#991B1B] hover:bg-[#FEE2E2]',
                  Icon: AlertCircle,
                }
              : toast.type === 'warning'
                ? {
                    box: 'border-[#D97706] bg-[#FFFBEB] text-[#78350F]',
                    iconBox: 'bg-[#D97706] text-white',
                    close: 'text-[#92400E] hover:bg-[#FEF3C7]',
                    Icon: AlertTriangle,
                  }
                : {
                    box: 'border-[#007ACC] bg-[#EBF6FC] text-[#003366]',
                    iconBox: 'bg-[#003366] text-white',
                    close: 'text-[#005599] hover:bg-[#CCE6FF]',
                    Icon: Info,
                  };

        const Icon = config.Icon;

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-sm font-medium shadow-xl ${config.box}`}
          >
            <div className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${config.iconBox}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fermer la notification"
              className={`rounded-md p-1 transition-colors ${config.close}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
