import React, { useRef } from 'react';
import {
  Calendar,
  Database,
  Download,
  Globe,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAppUpdater } from '../hooks/useAppUpdater';
import { useApp } from '../store/AppContext';
import { createStarterState } from '../store/seed';
import { createDefaultPreferences } from '../utils/constants';
import { getLocalTimeZone, toLocalDateStr } from '../utils/date';
import { createId } from '../utils/id';
import { downloadTextFile, generateICS, validateBackupData } from '../utils/ics';

export const SettingsPage: React.FC = () => {
  const { state, dispatch, activeYear, activeSubjects, activeEvents, notify } = useApp();
  const { currentVersion, isChecking, checkForUpdates, applyUpdate, updateAvailable, availableVersion } =
    useAppUpdater();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleManualUpdateCheck = async () => {
    const result = await checkForUpdates();
    if (result === 'updated') {
      notify('Nueva versión encontrada. Actualizando…', 'success');
    } else if (result === 'dev') {
      notify(`Versión local en desarrollo (v${currentVersion})`, 'info');
    } else {
      notify(`Ya tienes la última versión de esnupiflow (v${currentVersion})`, 'success');
    }
  };

  const handleExportJSON = () => {
    const filename = `esnupiflow-backup-${toLocalDateStr(new Date())}.json`;
    downloadTextFile(filename, JSON.stringify(state, null, 2), 'application/json');
    notify('Copia de seguridad completa descargada (.json)', 'success');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validation = validateBackupData(parsed);
        if (!validation.valid || !validation.data) {
          notify(validation.error || 'Archivo de respaldo inválido', 'error');
          return;
        }
        dispatch({ type: 'LOAD_STATE', payload: validation.data });
        notify('Datos restaurados correctamente desde tu copia de seguridad', 'success');
      } catch {
        notify('Error al leer el archivo JSON. Verifica que no esté corrupto.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleExportICS = (allYears: boolean) => {
    const evs = allYears ? state.events : activeEvents;
    const subjs = allYears ? state.subjects : activeSubjects;
    const ics = generateICS(evs, subjs, allYears ? 'esnupiflow Completo' : `esnupiflow - ${activeYear.name}`);
    downloadTextFile(
      allYears ? 'esnupiflow-todos-los-cursos.ics' : `esnupiflow-${activeYear.name.replace(/\s+/g, '-')}.ics`,
      ics,
      'text/calendar;charset=utf-8'
    );
    notify('Calendario exportado en formato .ics', 'success');
  };

  const handleStartCompletelyBlank = () => {
    const now = new Date();
    const calY = now.getFullYear();
    const startY = now.getMonth() >= 8 ? calY : calY - 1;
    const yearId = createId('year');
    dispatch({
      type: 'LOAD_STATE',
      payload: {
        version: 1,
        theme: state.theme,
        activeYearId: yearId,
        years: [
          {
            id: yearId,
            name: `Curso ${startY}-${startY + 1}`,
            startDate: `${startY}-09-01`,
            endDate: `${startY + 1}-07-15`,
            archived: false,
            gradingScale: { max: 10, pass: 5, label: '0 – 10 (España / Europa)' },
            creditUnit: 'ECTS',
            semesters: ['Semestre 1', 'Semestre 2', 'Anual'],
            convocatorias: ['Evaluación Continua', 'Ordinaria', 'Extraordinaria'],
            targetGPA: 8.0,
            createdAt: now.toISOString(),
          },
        ],
        subjects: [],
        goals: [],
        events: [],
        alarms: [],
        tasks: [],
        commitments: [],
        holidays: [],
        preferences: { [yearId]: createDefaultPreferences(yearId) },
        globalAlarmMuted: false,
        defaultAlarmSound: 'lavender',
        dismissedSuggestions: [],
        lastSavedAt: now.toISOString(),
      },
    });
    notify('Espacio limpio creado desde cero. ¡Listo para configurar tu curso!', 'success');
  };

  const handleReloadDemoData = () => {
    const demo = createStarterState();
    dispatch({ type: 'LOAD_STATE', payload: { ...demo, theme: state.theme } });
    notify('Datos de demostración recargados', 'info');
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Copias de Seguridad, Exportación y Ajustes
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tus datos se guardan automáticamente en tu dispositivo. Aquí puedes exportar respaldos, sincronizar tu calendario o reiniciar tu espacio.
        </p>
      </div>

      {/* System Status Banner */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-lavender-600 dark:text-lavender-400">
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
              Versión v{currentVersion}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Actualización automática activa en GitHub Pages.
          </p>
          <div className="mt-2.5 flex gap-2">
            {updateAvailable ? (
              <button
                type="button"
                onClick={applyUpdate}
                className="rounded-lg bg-lavender-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-lavender-700"
              >
                Actualizar a v{availableVersion}
              </button>
            ) : (
              <button
                type="button"
                disabled={isChecking}
                onClick={() => void handleManualUpdateCheck()}
                className="rounded-lg border border-[#E4E1EE] bg-[#FAF9FC] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-lavender-50 disabled:opacity-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
              >
                {isChecking ? 'Comprobando…' : 'Buscar actualizaciones'}
              </button>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Guardado automático activo
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Último guardado:{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {new Date(state.lastSavedAt).toLocaleString('es-ES')}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center gap-2 text-xs font-semibold text-lavender-600 dark:text-lavender-400">
            <Globe className="h-4 w-4" />
            Zona horaria detectada
          </div>
          <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">
            <strong>{getLocalTimeZone()}</strong> (fechas locales sin desfase UTC)
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAE7F2] bg-white p-4 dark:border-[#252A3C] dark:bg-[#181B26]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slateblue-600 dark:text-slateblue-300">
            <Database className="h-4 w-4" />
            Volumen almacenado
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {state.years.length} cursos · {state.subjects.length} asignaturas · {state.events.length} eventos · {state.tasks.length} tareas
          </p>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Copia de seguridad completa (JSON)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Descarga un archivo con todos tus cursos académicos, asignaturas, calificaciones, calendario, tareas, alarmas y preferencias para guardar en la nube o mover a otro dispositivo.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 rounded-xl bg-lavender-600 px-4 py-2 text-xs font-semibold text-white hover:bg-lavender-700"
            >
              <Download className="h-4 w-4" />
              Descargar copia (.json)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJSON}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
            >
              <Upload className="h-4 w-4 text-lavender-500" />
              Restaurar copia (.json)
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Exportación de calendarios y horarios (.ics)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Genera un archivo estándar iCalendar (RFC 5545) con tus sesiones, clases, trabajo, exámenes y alarmas <code>VALARM</code> listo para importar en Google Calendar, Apple Calendar o Outlook.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => handleExportICS(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slateblue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slateblue-700"
            >
              <Calendar className="h-4 w-4" />
              Exportar {activeYear.name} (.ics)
            </button>
            <button
              type="button"
              onClick={() => handleExportICS(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
            >
              <Download className="h-4 w-4 text-slateblue-500" />
              Exportar todos los cursos
            </button>
          </div>
        </section>
      </div>

      {/* Workspace Reset Options */}
      <section className="rounded-2xl border border-[#EAE7F2] bg-white p-5 dark:border-[#252A3C] dark:bg-[#181B26]">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Inicialización del espacio de trabajo
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          ¿Prefieres empezar tu curso académico completamente en blanco sin los datos iniciales de ejemplo? Puedes vaciar el espacio o recargar el ejemplo en cualquier momento.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleStartCompletelyBlank}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
          >
            <RotateCcw className="h-4 w-4" />
            Empezar curso limpio desde cero
          </button>
          <button
            type="button"
            onClick={handleReloadDemoData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E1EE] bg-[#FAF9FC] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-lavender-50 dark:border-[#2A2F42] dark:bg-[#131620] dark:text-slate-200"
          >
            <Sparkles className="h-4 w-4 text-lavender-500" />
            Cargar datos de ejemplo adaptativos
          </button>
        </div>
      </section>
    </div>
  );
};
