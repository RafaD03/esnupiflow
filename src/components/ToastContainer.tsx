import React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useApp } from '../store/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 bottom-20 z-50 flex flex-col gap-2 md:bottom-5">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          ) : t.type === 'error' ? (
            <XCircle className="h-4 w-4 text-rose-500" />
          ) : (
            <Info className="h-4 w-4 text-lavender-500" />
          );

        return (
          <div
            key={t.id}
            className="animate-fade-up pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#E7E4F0] bg-white/95 px-4 py-2.5 text-sm font-medium text-slate-800 shadow-lg backdrop-blur-md dark:border-[#2D3246] dark:bg-[#1E2230]/95 dark:text-slate-100"
          >
            {icon}
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
};
