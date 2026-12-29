# esnupiflow — Organizador Universitario Inteligente

Aplicación web personal para organizar estudios universitarios, trabajo, horarios, tareas, Pomodoro, alarmas y seguimiento académico durante toda tu carrera.

- **Web en vivo (actualización automática):** https://rafad03.github.io/esnupiflow/
- **Versión actual:** `v0.1`

## Funcionalidades principales

- **Organización académica:** cursos reutilizables año tras año, asignaturas con créditos/dificultad/prioridad, temarios, exámenes/entregas, medias ponderadas automáticas y objetivos académicos.
- **Generador inteligente de horarios:** crea sesiones realistas con objetivos concretos respetando sueño, clases, trabajo, festivos y reserva de tiempo libre, además de redistribuir sesiones no cumplidas sin sobrecargar el día siguiente.
- **Calendario y agenda:** vistas diaria, semanal y mensual con prevención de solapamientos y exportación `.ics` (RFC 5545 con `VALARM`).
- **Modo Pomodoro personalizable:** tiempos de enfoque, descansos y ciclos modificables en tiempo real, preajustes, mini-temporizador flotante y registro automático en el calendario.
- **Alarmas y notificaciones:** tonos sintetizados offline (Web Audio API), notificaciones del navegador + Service Worker y posposición.
- **Rendimiento y estadísticas:** gráficos con Recharts (horas por asignatura, planificado vs real, evolución de notas y comparativa entre cursos).
- **Asistente inteligente:** análisis de disponibilidad, detector de semanas de alta carga, sugerencias de descanso y reorganizador ante imprevistos.
- **Privacidad y copias de seguridad:** guardado automático local en tu navegador con exportación/restauración completa en `.json`.

## Despliegue y actualización automática

Cada vez que subes cambios a la rama `main` o publicas una etiqueta de versión (`v0.2`, `v0.3`, etc.):

1. **GitHub Actions** ([deploy.yml](.github/workflows/deploy.yml)) ejecuta automáticamente `oxlint --deny-warnings`, `tsc -b`, `vitest run` y `vite build`.
2. Si todo pasa, despliega la nueva versión automáticamente en **GitHub Pages**.
3. La app detecta automáticamente el nuevo `version.json` / Service Worker al abrirse o volver a la pestaña y se actualiza conservando intactos todos tus datos locales.

### Cómo publicar una nueva versión (ej. `0.2`)

```bash
npm version 0.2.0 --no-git-tag-version
git add -A
git commit -m "release: v0.2"
git tag -a v0.2 -m "esnupiflow v0.2"
git push origin main --tags
```

## Desarrollo local

```bash
npm install
npm run dev      # Servidor local en http://localhost:5173
npm run verify   # Lint estricto + TypeScript + Tests + Build
```
