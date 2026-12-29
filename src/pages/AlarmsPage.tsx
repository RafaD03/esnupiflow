import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  Info,
  Plus,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { useToday } from '../hooks/useToday';
import { useApp } from '../store/AppContext';
import type { AlarmSoundId, StandaloneAlarm } from '../types';
import { playAlarmSound } from '../utils/audio';
import { ALARM_SOUNDS, DAYS_SHORT, WEEKDAYS_MON_FIRST } from '../utils/constants';
import { formatShortDate, toLocalDateStr } from '../utils/date';
import { createId } from '../utils/id';
import { downloadTextFile, generateICS } from '../utils/ics';

interface AlarmsPageProps {
  onTestAlarm: (sound: AlarmSoundId) => void;
}

export const AlarmsPage: React.FC<AlarmsPageProps> = ({ onTestAlarm }) => {
  const {
    state,
    dispatch,
    activeYear,
    activeSubjects,
    activeEvents,
    activeAlarms,
    notify,
  } = useApp();

  const [permission, setPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  // Modal state for new standalone alarm
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('08:30');
  const [date, setDate] = useState(() => toLocalDateStr());
  const [recurrence, setRecurrence] = useState<StandaloneAlarm['recurrence']>('weekdays');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [sound, setSound] = useState<AlarmSoundId>(state.defaultAlarmSound);
  const [notes, setNotes] = useState('');

  const today = useToday();

  const upcomingEventAlarms = useMemo(() => {
    return activeEvents
      .filter((e) => e.status === 'scheduled' && e.date >= today)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
      .slice(0, 15);
  }, [activeEvents, today]);

  const requestNotifications = async () => {
    if (!('Notification' in window)) {
      notify('Tu navegador no soporta la API de Notificaciones', 'warning');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      if (res === 'granted') {
        notify('¡Notificaciones del dispositivo activadas!', 'success');
      } else {
        notify('Permiso de notificaciones denegado en el navegador', 'warning');
      }
    } catch {
      notify('No se pudo solicitar permiso de notificaciones', 'error');
    }
  };

  const handleCreateAlarm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload: StandaloneAlarm = {
      id: createId('al'),
      yearId: activeYear.id,
      title: title.trim(),
      time,
      date: recurrence === 'once' ? date : undefined,
      daysOfWeek:
        recurrence === 'daily'
          ? [0, 1, 2, 3, 4, 5, 6]
          : recurrence === 'weekdays'
            ? [1, 2, 3, 4, 5]
            : daysOfWeek,
      recurrence,
      enabled: true,
      sound,
      notes: notes.trim() || undefined,
    };
    dispatch({ type: 'UPSERT_ALARM', payload });
    setModalOpen(false);
    setTitle('');
    setNotes('');
    notify('Alarma programada correctamente', 'success');
  };

  const handleExportIcsAlarms = () => {
    const ics = generateICS(activeEvents, activeSubjects, `esnupiflow Alarmas - ${activeYear.name}`);
    downloadTextFile('esnupiflow-alarmas.ics', ics, 'text/calendar;charset=utf-8');
    notify('Archivo .ics con alarmas VALARM descargado', 'success');
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Alarmas y Notificaciones
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configura avisos sonoros, recordatorios recurrentes, notificaciones del sistema y posposición.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onTestAlarm(state.defaultAlarmSound)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-200"
          >
            <BellRing className="h-4 w-4 text-lavender-500" />
            Probar alarma ahora
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-lavender-700"
          >
            <Plus className="h-4 w-4" />
            Nueva alarma
          </button>
        </div>
      </div>

      {/* System status & global sound settings */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
              Notificaciones del dispositivo
            </h2>
            {permission === 'granted' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : (
              <BellOff className="h-4 w-4 text-amber-500" />
            )}
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            {permission === 'granted'
              ? 'Activadas en este navegador'
              : permission === 'denied'
                ? 'Bloqueadas en ajustes del navegador'
                : permission === 'unsupported'
                  ? 'No soportadas en este navegador'
                  : 'Pendiente de permiso'}
          </p>
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button
              type="button"
              onClick={requestNotifications}
              className="mt-3 rounded-xl bg-lavender-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              Activar notificaciones
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
              Sonido predeterminado
            </h2>
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'SET_GLOBAL_MUTE', payload: !state.globalAlarmMuted })
              }
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                state.globalAlarmMuted
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
              }`}
            >
              {state.globalAlarmMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" /> Silenciado
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" /> Activo
                </>
              )}
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <select
              value={state.defaultAlarmSound}
              onChange={(e) =>
                dispatch({
                  type: 'SET_DEFAULT_SOUND',
                  payload: e.target.value as AlarmSoundId,
                })
              }
              className="flex-1 rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-1.5 text-xs font-medium dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            >
              {ALARM_SOUNDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.description}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => playAlarmSound(state.defaultAlarmSound)}
              className="rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] p-2 text-lavender-600 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620]"
              title="Escuchar tono"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
              Sincronización nativa móvil
            </h2>
            <Smartphone className="h-4 w-4 text-lavender-500" />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Exporta tus eventos con etiquetas <code className="font-mono">VALARM</code> a Google Calendar o Apple Calendar para avisos nativos aunque el navegador esté cerrado.
          </p>
          <button
            type="button"
            onClick={handleExportIcsAlarms}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-lavender-200 bg-lavender-50 px-3 py-1.5 text-xs font-semibold text-lavender-700 hover:bg-lavender-100 dark:border-lavender-800/60 dark:bg-lavender-950/40 dark:text-lavender-300"
          >
            <Download className="h-3.5 w-3.5" /> Exportar .ics con alarmas
          </button>
        </div>
      </div>

      {/* Main 2-col alarms layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Standalone & Recurring Alarms */}
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Alarmas independientes y recurrentes ({activeAlarms.length})
            </h2>
          </div>

          {activeAlarms.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No tienes alarmas independientes todavía. Crea una alarma diaria o semanal.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeAlarms.map((al) => (
                <div
                  key={al.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                    al.enabled
                      ? 'border-[#ECEAF4] bg-[#FAF9FC] dark:border-[#262B3D] dark:bg-[#131620]'
                      : 'border-[#ECEAF4] opacity-55 dark:border-[#262B3D]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {al.time}
                      </span>
                      <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {al.title}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {al.recurrence === 'once'
                        ? `Una vez (${al.date ? formatShortDate(al.date) : 'hoy'})`
                        : al.recurrence === 'daily'
                          ? 'Todos los días'
                          : al.recurrence === 'weekdays'
                            ? 'Lunes a viernes'
                            : al.daysOfWeek.map((d) => DAYS_SHORT[d]).join(', ')}
                      {' · '}
                      Tono: {ALARM_SOUNDS.find((s) => s.id === al.sound)?.name || al.sound}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => playAlarmSound(al.sound)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-lavender-50 hover:text-lavender-600"
                      title="Probar sonido"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <input
                      type="checkbox"
                      checked={al.enabled}
                      onChange={() =>
                        dispatch({
                          type: 'UPSERT_ALARM',
                          payload: { ...al, enabled: !al.enabled },
                        })
                      }
                      className="h-4 w-4 cursor-pointer accent-lavender-600"
                      title="Activar/Desactivar"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'DELETE_ALARM', payload: al.id });
                        notify('Alarma eliminada', 'info');
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Calendar Activity Reminders */}
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Recordatorios de actividades próximas
            </h2>
          </div>

          {upcomingEventAlarms.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No hay actividades programadas próximas.
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingEventAlarms.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#ECEAF4] bg-[#FAF9FC] px-3.5 py-2.5 dark:border-[#262B3D] dark:bg-[#131620]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatShortDate(ev.date)} · {ev.startTime}–{ev.endTime}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={ev.alarmOffsetMinutes}
                      disabled={!ev.alarmEnabled}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPSERT_EVENT',
                          payload: { ...ev, alarmOffsetMinutes: Number(e.target.value) },
                        })
                      }
                      className="rounded-lg border border-[#E4E1EE] bg-white px-2 py-1 text-[11px] disabled:opacity-45 dark:border-[#2A2F42] dark:bg-[#181B26] dark:text-slate-200"
                    >
                      <option value={0}>Exacta</option>
                      <option value={5}>-5m</option>
                      <option value={10}>-10m</option>
                      <option value={15}>-15m</option>
                      <option value={30}>-30m</option>
                      <option value={60}>-1h</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'UPSERT_EVENT',
                          payload: { ...ev, alarmEnabled: !ev.alarmEnabled },
                        })
                      }
                      className={`rounded-lg p-1.5 transition ${
                        ev.alarmEnabled
                          ? 'bg-lavender-100 text-lavender-700 dark:bg-lavender-900/50 dark:text-lavender-300'
                          : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                      }`}
                      title={ev.alarmEnabled ? 'Desactivar recordatorio' : 'Activar recordatorio'}
                    >
                      {ev.alarmEnabled ? (
                        <Bell className="h-3.5 w-3.5" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Transparent Technical Explanation of Browser Notification Limitations & Viable Alternatives */}
      <section className="rounded-2xl border border-slateblue-200/80 bg-slateblue-50/70 p-5 dark:border-slateblue-800/60 dark:bg-slateblue-900/25">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-slateblue-600 dark:text-slateblue-300" />
          <div className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Cómo funcionan las alarmas en el navegador y alternativas cuando la app está cerrada
            </h3>
            <p>
              <strong>Limitación técnica de los navegadores web:</strong> esnupiflow funciona 100% en tu dispositivo (sin servidores externos ni suscripciones) mediante Web Notifications, Service Worker y Web Audio API. Mientras tengas esnupiflow abierto en una pestaña (aunque esté en segundo plano o minimizada) o instalado como app PWA abierta, las alarmas sonarán y mostrarán notificaciones nativas del sistema con botones de <em>Posponer</em> y <em>Completar</em>. Sin embargo, por política de ahorro de batería y seguridad de Chrome, Edge, Safari y Firefox, un sitio web local <strong>no puede despertar temporizadores JavaScript si el navegador está completamente cerrado</strong> sin un servidor backend de Push (Web Push / VAPID).
            </p>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Alternativas viables incluidas hoy en esnupiflow:
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <strong>Exportación <code>.ics</code> con alarmas <code>VALARM</code> integradas:</strong> Descarga tu horario desde el botón superior e impórtalo en Google Calendar, Apple Calendar o Outlook. Así tu móvil y ordenador dispararán alarmas nativas del sistema operativo aunque el navegador esté cerrado o sin conexión.
              </li>
              <li>
                <strong>Instalar esnupiflow como PWA (Aplicación de escritorio/móvil):</strong> Desde la barra de direcciones de tu navegador ("Instalar esnupiflow") puedes mantenerlo anclado en segundo plano con consumo mínimo.
              </li>
              <li>
                <strong>Arquitectura escalable a Web Push:</strong> El Service Worker (<code>public/sw.js</code>) ya está preparado para recibir eventos push si en el futuro deseas conectarlo a un servidor personal de notificaciones.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Modal: New Standalone Alarm */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Programar nueva alarma"
      >
        <form onSubmit={handleCreateAlarm} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Etiqueta *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Empezar bloque de repaso matutino"
              className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Hora
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Repetición
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as StandaloneAlarm['recurrence'])}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                <option value="once">Una vez</option>
                <option value="daily">Todos los días</option>
                <option value="weekdays">Lunes a viernes</option>
                <option value="weekly">Días personalizados</option>
              </select>
            </div>
          </div>

          {recurrence === 'once' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Fecha
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-sm dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              />
            </div>
          )}

          {recurrence === 'weekly' && (
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS_MON_FIRST.map((dow) => {
                const active = daysOfWeek.includes(dow);
                return (
                  <button
                    key={dow}
                    type="button"
                    onClick={() =>
                      setDaysOfWeek((prev) =>
                        prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      active
                        ? 'bg-lavender-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {DAYS_SHORT[dow]}
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Sonido
            </label>
            <div className="flex gap-2">
              <select
                value={sound}
                onChange={(e) => setSound(e.target.value as AlarmSoundId)}
                className="flex-1 rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
              >
                {ALARM_SOUNDS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => playAlarmSound(sound)}
                className="rounded-xl border border-[#E4E1EE] px-3 py-2 text-lavender-600 hover:bg-lavender-50 dark:border-[#2A2F42]"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nota o mensaje del recordatorio (opcional)"
            className="w-full rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-3 py-2 text-xs dark:border-[#2A2F42] dark:bg-[#131620] dark:text-white"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-lavender-600 px-5 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              Guardar alarma
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
