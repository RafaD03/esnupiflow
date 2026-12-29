# esnupiflow — Organizador Universitario Inteligente (Escritorio)

Aplicación de escritorio (Electron + React + TypeScript) para organizar tus estudios universitarios, trabajo y vida personal desde cero.

- **Descargas y Releases (con `latest.yml` para auto-actualización):** https://github.com/RafaD03/esnupiflow/releases
- **Versión web complementaria (GitHub Pages):** https://rafad03.github.io/esnupiflow/
- **Versión actual:** `v0.1` (`0.1.0`)

## Empieza en blanco, a tu medida

Al abrir **esnupiflow** por primera vez, tu espacio comienza **completamente en blanco** para que añadas tus propias asignaturas, exámenes, entregas, horarios de clase/trabajo y descansos. A partir de tus datos reales, la app te ayuda a generar horarios equilibrados, gestionar tareas, usar el Pomodoro modificable, programar alarmas y consultar tus estadísticas.

## Auto-actualización automática (`electron-updater` + `latest.yml`)

Cada vez que subes una nueva etiqueta de versión (por ejemplo `v0.2`):

1. **GitHub Actions** ([release-desktop.yml](.github/workflows/release-desktop.yml)) compila automáticamente el instalador de escritorio para Windows (`esnupiflow-Setup-<version>.exe`), su `.blockmap` y el manifiesto **`latest.yml`**, y los sube a la **GitHub Release**.
2. La aplicación de escritorio instalada comprueba `latest.yml` automáticamente al abrirse (y cada 30 minutos) mediante `electron-updater`, descarga la actualización en segundo plano y te avisa para reiniciar e instalar sin perder ninguno de tus datos locales.

### Cómo publicar una nueva versión (ej. `0.2`)

```powershell
npm.cmd version 0.2.0 --no-git-tag-version
git add -A
git commit -m "release: v0.2"
git tag -a v0.2 -m "esnupiflow v0.2"
git push origin main --tags
```

## Comandos locales

```powershell
npm.cmd install
npm.cmd run dev             # Modo desarrollo web
npm.cmd run verify          # Lint estricto + TypeScript + Tests + Build web
npm.cmd run electron:build  # Genera instalador Windows (.exe + latest.yml) en /release
```
