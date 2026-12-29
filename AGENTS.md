# StudyFlow — Engineering Standards & Multi-Agent Swarm Guide

This repository is structured for fast, parallel multi-agent iteration (e.g., Helium workers + Neon coordinator validation).

## 1. Architecture & File Ownership Slices

To avoid merge conflicts when running parallel agents, assign work along these clean boundaries:

| Slice | Owned Paths | Responsibility |
| --- | --- | --- |
| **Core Domain & Utils** | `src/types/`, `src/utils/` | Pure TypeScript models, timezone-safe local date helpers, grade math, overlap detection, ICS/JSON export, Web Audio synth, Pomodoro math |
| **Intelligence Engines** | `src/engine/` | Deterministic smart schedule generator, missed-item redistributor, assistant workload/overlap/habit analyzer |
| **State & Timers** | `src/store/`, `src/hooks/` | `AppContext` (localStorage auto-save), `PomodoroContext` (wall-clock timer), `useAlarmEngine` (Web Notifications + SW) |
| **UI Primitives** | `src/components/` | `Modal` (always `createPortal(..., document.body)`), `Sidebar`, `EventModal`, `AlarmOverlay`, `PomodoroMiniWidget`, `ToastContainer` |
| **Feature Pages** | `src/pages/` | Self-contained feature views (`Dashboard`, `Academics`, `Scheduler`, `Calendar`, `Tasks`, `Pomodoro`, `Alarms`, `Analytics`, `Assistant`, `Courses`, `Settings`) |
| **Automated Tests** | `src/engine/__tests__/` | Vitest suites covering engines, utils, and domain invariants |

## 2. Mandatory Quality Standards

1. **Zero Warnings Policy**: `oxlint --deny-warnings` must exit 0.
   - Never call impure functions (`new Date()`, `Date.now()`, `Math.random()`) directly during React render; initialize via lazy `useState(() => ...)` or pure hooks (`useToday`).
   - Never read or write `ref.current` during render; sync refs inside `useEffect`.
   - Keep React context files exporting only components (move hooks/helpers to dedicated modules for Vite Fast Refresh).
2. **Strict TypeScript**: `tsc -b` must pass with 0 errors. No `any`.
3. **Timezone Safety**: Never use `new Date().toISOString().slice(0, 10)` for local calendar dates. Always use `toLocalDateStr()` and helpers from `src/utils/date.ts`.
4. **UI & Accessibility Standards**:
   - All modals MUST use `src/components/Modal.tsx` (portaled to `document.body`).
   - All Recharts cards MUST use `min-w-0 overflow-hidden` to prevent grid overflow.
   - Preserve light + dark mode contrast (`dark:` classes) and Spanish UI copy matching Notion/Structured/Todoist lavender-slate palette.
5. **Performance**: Keep route pages code-split with `React.lazy` + `Suspense` so initial bundles stay lean.

## 3. Coordinator Validation Gate

Before accepting any agent's work, run:

```powershell
npm.cmd run verify
```

Which enforces:
1. `oxlint --deny-warnings`
2. `tsc -b`
3. `vitest run`
4. `vite build`
