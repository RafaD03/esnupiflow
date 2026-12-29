import { useCallback, useEffect, useRef } from 'react';
import { useApp } from '../store/AppContext';
import type { AlarmSoundId } from '../types';
import { playAlarmSound } from '../utils/audio';
import {
  durationMinutes,
  getDayOfWeek,
  parseLocalDateTime,
  toLocalDateStr,
} from '../utils/date';
import { getEventsForDate } from '../utils/overlap';

export function useAlarmEngine() {
  const {
    state,
    dispatch,
    activeEvents,
    activeAlarms,
    pushAlarmAlert,
    dismissAlarmAlert,
    notify,
  } = useApp();

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  // Register Service Worker for PWA & notification actions (web only, not file:// Electron)
  useEffect(() => {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .then((reg) => {
          swRegRef.current = reg;
        })
        .catch(() => {
          // Graceful fallback if SW is unavailable
        });

      const onSwMessage = (event: MessageEvent) => {
        const msg = event.data;
        if (!msg || msg.type !== 'NOTIFICATION_ACTION') return;
        if (msg.action === 'snooze' && msg.eventId) {
          const ev = state.events.find((e) => e.id === msg.eventId);
          if (ev) {
            const snoozeUntil = new Date(Date.now() + 10 * 60000).toISOString();
            dispatch({
              type: 'UPSERT_EVENT',
              payload: { ...ev, alarmSnoozedUntil: snoozeUntil },
            });
            notify('Alarma pospuesta 10 minutos', 'info');
          }
        } else if (msg.action === 'complete' && msg.eventId) {
          const ev = state.events.find((e) => e.id === msg.eventId);
          if (ev) {
            dispatch({
              type: 'UPSERT_EVENT',
              payload: {
                ...ev,
                status: 'completed',
                actualMinutes: ev.actualMinutes || durationMinutes(ev.startTime, ev.endTime),
              },
            });
            notify(`"${ev.title}" marcada como completada`, 'success');
          }
        }
      };

      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      };
    }
  }, [dispatch, notify, state.events]);

  const sendSystemNotification = useCallback(
    (title: string, body: string, data: { alarmId?: string; eventId?: string }) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      const options: NotificationOptions & { actions?: Array<{ action: string; title: string }> } = {
        body,
        icon: `${import.meta.env.BASE_URL}esnupiflow-icon.jpg`,
        badge: `${import.meta.env.BASE_URL}esnupiflow-icon.jpg`,
        tag: `esnupiflow_${data.eventId || data.alarmId || Date.now()}`,
        requireInteraction: true,
        data,
      };

      if (swRegRef.current && typeof swRegRef.current.showNotification === 'function') {
        options.actions = [
          { action: 'snooze', title: 'Posponer 10 min' },
          ...(data.eventId ? [{ action: 'complete', title: 'Completar' }] : []),
        ];
        swRegRef.current.showNotification(title, options).catch(() => {
          try {
            new Notification(title, options);
          } catch {
            // ignore
          }
        });
      } else {
        try {
          new Notification(title, options);
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const fireAlert = useCallback(
    (params: {
      id: string;
      sourceType: 'event' | 'alarm';
      sourceId: string;
      title: string;
      subtitle: string;
      timeLabel: string;
      sound: AlarmSoundId;
    }) => {
      if (!state.globalAlarmMuted) {
        playAlarmSound(params.sound);
      }
      sendSystemNotification(`esnupiflow · ${params.title}`, params.subtitle, {
        eventId: params.sourceType === 'event' ? params.sourceId : undefined,
        alarmId: params.sourceType === 'alarm' ? params.sourceId : undefined,
      });
      pushAlarmAlert({
        ...params,
        firedAt: new Date().toISOString(),
      });
    },
    [pushAlarmAlert, sendSystemNotification, state.globalAlarmMuted]
  );

  // Alarm check loop every 5 seconds
  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const todayStr = toLocalDateStr(now);
      const todayDow = getDayOfWeek(todayStr);

      // 1. Check calendar event alarms for today
      const todayEvents = getEventsForDate(activeEvents, todayStr);
      for (const ev of todayEvents) {
        if (!ev.alarmEnabled || ev.status !== 'scheduled') continue;

        // Check snoozed trigger first
        if (ev.alarmSnoozedUntil) {
          const snoozeMs = new Date(ev.alarmSnoozedUntil).getTime();
          if (nowMs >= snoozeMs && nowMs - snoozeMs < 90000) {
            const key = `snooze_${ev.alarmSnoozedUntil}`;
            if (ev.alarmTriggeredKey !== key) {
              dispatch({
                type: 'UPSERT_EVENT',
                payload: {
                  ...ev,
                  alarmSnoozedUntil: undefined,
                  alarmTriggeredKey: key,
                },
              });
              fireAlert({
                id: `${ev.id}_${key}`,
                sourceType: 'event',
                sourceId: ev.id,
                title: ev.title,
                subtitle: ev.objective || `Recordatorio pospuesto · ${ev.startTime}–${ev.endTime}`,
                timeLabel: ev.startTime,
                sound: ev.alarmSound || state.defaultAlarmSound,
              });
            }
          }
          continue;
        }

        const eventStart = parseLocalDateTime(todayStr, ev.startTime);
        const triggerMs = eventStart.getTime() - (ev.alarmOffsetMinutes || 0) * 60000;
        const delta = nowMs - triggerMs;

        // Fire within a 90-second window after trigger time
        if (delta >= 0 && delta < 90000) {
          const instanceKey = `${todayStr}_${ev.startTime}_${ev.alarmOffsetMinutes}`;
          if (ev.alarmTriggeredKey !== instanceKey) {
            dispatch({
              type: 'UPSERT_EVENT',
              payload: { ...ev, alarmTriggeredKey: instanceKey },
            });
            const leadText =
              ev.alarmOffsetMinutes > 0
                ? `Empieza en ${ev.alarmOffsetMinutes} min (${ev.startTime})`
                : `Empieza ahora (${ev.startTime})`;
            fireAlert({
              id: `${ev.id}_${instanceKey}`,
              sourceType: 'event',
              sourceId: ev.id,
              title: ev.title,
              subtitle: ev.objective ? `${leadText} · ${ev.objective}` : leadText,
              timeLabel: ev.startTime,
              sound: ev.alarmSound || state.defaultAlarmSound,
            });
          }
        }
      }

      // 2. Check standalone alarms
      for (const al of activeAlarms) {
        if (!al.enabled) continue;

        if (al.snoozedUntil) {
          const snoozeMs = new Date(al.snoozedUntil).getTime();
          if (nowMs >= snoozeMs && nowMs - snoozeMs < 90000) {
            const key = `snooze_${al.snoozedUntil}`;
            if (al.lastTriggeredKey !== key) {
              dispatch({
                type: 'UPSERT_ALARM',
                payload: { ...al, snoozedUntil: undefined, lastTriggeredKey: key },
              });
              fireAlert({
                id: `${al.id}_${key}`,
                sourceType: 'alarm',
                sourceId: al.id,
                title: al.title,
                subtitle: al.notes || 'Alarma pospuesta',
                timeLabel: al.time,
                sound: al.sound || state.defaultAlarmSound,
              });
            }
          }
          continue;
        }

        let matchesToday = false;
        if (al.recurrence === 'once') {
          matchesToday = !al.date || al.date === todayStr;
        } else if (al.recurrence === 'daily') {
          matchesToday = true;
        } else if (al.recurrence === 'weekdays') {
          matchesToday = todayDow >= 1 && todayDow <= 5;
        } else if (al.recurrence === 'weekly') {
          matchesToday = al.daysOfWeek.includes(todayDow);
        }

        if (!matchesToday) continue;

        const alarmTime = parseLocalDateTime(todayStr, al.time);
        const delta = nowMs - alarmTime.getTime();
        if (delta >= 0 && delta < 90000) {
          const instanceKey = `${todayStr}_${al.time}`;
          if (al.lastTriggeredKey !== instanceKey) {
            dispatch({
              type: 'UPSERT_ALARM',
              payload: {
                ...al,
                lastTriggeredKey: instanceKey,
                enabled: al.recurrence === 'once' ? false : al.enabled,
              },
            });
            fireAlert({
              id: `${al.id}_${instanceKey}`,
              sourceType: 'alarm',
              sourceId: al.id,
              title: al.title,
              subtitle: al.notes || `Alarma programada · ${al.time}`,
              timeLabel: al.time,
              sound: al.sound || state.defaultAlarmSound,
            });
          }
        }
      }
    };

    checkAlarms();
    const timer = window.setInterval(checkAlarms, 5000);
    return () => window.clearInterval(timer);
  }, [activeAlarms, activeEvents, dispatch, fireAlert, state.defaultAlarmSound]);

  const snoozeAlert = useCallback(
    (alertId: string, sourceType: 'event' | 'alarm', sourceId: string, minutes: number) => {
      const snoozeUntil = new Date(Date.now() + minutes * 60000).toISOString();
      if (sourceType === 'event') {
        const ev = state.events.find((e) => e.id === sourceId);
        if (ev) {
          dispatch({ type: 'UPSERT_EVENT', payload: { ...ev, alarmSnoozedUntil: snoozeUntil } });
        }
      } else {
        const al = state.alarms.find((a) => a.id === sourceId);
        if (al) {
          dispatch({ type: 'UPSERT_ALARM', payload: { ...al, snoozedUntil: snoozeUntil, enabled: true } });
        }
      }
      dismissAlarmAlert(alertId);
      notify(`Alarma pospuesta ${minutes} minutos`, 'info');
    },
    [dismissAlarmAlert, dispatch, notify, state.alarms, state.events]
  );

  const completeEventFromAlert = useCallback(
    (alertId: string, eventId: string) => {
      const ev = state.events.find((e) => e.id === eventId);
      if (ev) {
        dispatch({
          type: 'UPSERT_EVENT',
          payload: {
            ...ev,
            status: 'completed',
            actualMinutes: ev.actualMinutes || durationMinutes(ev.startTime, ev.endTime),
          },
        });
        notify(`"${ev.title}" marcada como completada`, 'success');
      }
      dismissAlarmAlert(alertId);
    },
    [dismissAlarmAlert, dispatch, notify, state.events]
  );

  const triggerTestAlarm = useCallback(
    (sound: AlarmSoundId) => {
      fireAlert({
        id: `test_${Date.now()}`,
        sourceType: 'alarm',
        sourceId: 'test',
        title: 'Prueba de alarma esnupiflow',
        subtitle: 'Así recibirás tus avisos de estudio, clases, trabajo y entregas.',
        timeLabel: 'Ahora',
        sound,
      });
    },
    [fireAlert]
  );

  return {
    snoozeAlert,
    completeEventFromAlert,
    triggerTestAlarm,
  };
}
