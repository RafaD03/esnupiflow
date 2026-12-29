import React from 'react';
import { BellRing, Check, Clock, Volume2, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { playAlarmSound } from '../utils/audio';

interface AlarmOverlayProps {
  onSnooze: (id: string, sourceType: 'event' | 'alarm', sourceId: string, minutes: number) => void;
  onCompleteEvent: (id: string, eventId: string) => void;
}

export const AlarmOverlay: React.FC<AlarmOverlayProps> = ({
  onSnooze,
  onCompleteEvent,
}) => {
  const { activeAlarmAlerts, dismissAlarmAlert } = useApp();

  if (activeAlarmAlerts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-md flex-col gap-3">
      {activeAlarmAlerts.map((alert) => (
        <div
          key={alert.id}
          className="animate-alarm-ring animate-fade-up rounded-2xl border border-lavender-300 bg-white p-4 shadow-2xl dark:border-lavender-600/60 dark:bg-[#1B1F2D]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lavender-100 text-lavender-600 dark:bg-lavender-900/50 dark:text-lavender-300">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold tracking-wide text-lavender-600 uppercase dark:text-lavender-400">
                    Alarma · {alert.timeLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => playAlarmSound(alert.sound)}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-lavender-600 dark:hover:bg-slate-800"
                    title="Repetir sonido"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <h4 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {alert.title}
                </h4>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {alert.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissAlarmAlert(alert.id)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="Descartar alarma"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {alert.sourceType === 'event' && (
              <button
                type="button"
                onClick={() => onCompleteEvent(alert.id, alert.sourceId)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-lavender-700"
              >
                <Check className="h-3.5 w-3.5" />
                Marcar completada
              </button>
            )}
            {alert.sourceId !== 'test' && (
              <>
                <button
                  type="button"
                  onClick={() => onSnooze(alert.id, alert.sourceType, alert.sourceId, 5)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Clock className="h-3 w-3" />
                  +5 min
                </button>
                <button
                  type="button"
                  onClick={() => onSnooze(alert.id, alert.sourceType, alert.sourceId, 15)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Clock className="h-3 w-3" />
                  +15 min
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => dismissAlarmAlert(alert.id)}
              className="ml-auto text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Descartar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
