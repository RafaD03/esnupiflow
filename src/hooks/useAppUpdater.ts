import { useCallback, useEffect, useState } from 'react';

interface RemoteVersionManifest {
  version: string;
  semver?: string;
  buildId: string;
}

export interface AppUpdateState {
  isDesktop: boolean;
  currentVersion: string;
  availableVersion: string | null;
  downloadPercent: number | null;
  updateReadyToInstall: boolean;
  isChecking: boolean;
  updateAvailable: boolean;
  checkForUpdates: () => Promise<'updated' | 'latest' | 'dev'>;
  applyUpdate: () => void;
}

const CHECK_INTERVAL_MS = 5 * 60 * 1000;

export function useAppUpdater(): AppUpdateState {
  const isDesktop =
    typeof window !== 'undefined' && Boolean(window.esnupiflowDesktop?.isDesktop);

  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);
  const [updateReadyToInstall, setUpdateReadyToInstall] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const applyUpdate = useCallback(() => {
    if (window.esnupiflowDesktop?.isDesktop) {
      void window.esnupiflowDesktop.installUpdate();
      return;
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        })
        .catch(() => {})
        .finally(() => {
          window.location.reload();
        });
    } else {
      window.location.reload();
    }
  }, []);

  const checkForUpdates = useCallback(async (): Promise<'updated' | 'latest' | 'dev'> => {
    // Desktop (Electron + electron-updater using latest.yml from GitHub Releases)
    if (window.esnupiflowDesktop?.isDesktop) {
      setIsChecking(true);
      try {
        const res = await window.esnupiflowDesktop.checkForUpdates();
        if (res.state === 'dev') return 'dev';
        if (res.version && res.version !== __APP_VERSION__) {
          setAvailableVersion(res.version);
          return 'updated';
        }
        return 'latest';
      } catch {
        return 'latest';
      } finally {
        setIsChecking(false);
      }
    }

    // Web (GitHub Pages version.json)
    if (!import.meta.env.PROD) {
      return 'dev';
    }
    setIsChecking(true);
    try {
      const url = `${import.meta.env.BASE_URL}version.json?t=${Date.now()}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return 'latest';
      const remote = (await res.json()) as RemoteVersionManifest;
      if (remote.buildId && remote.buildId !== __APP_BUILD_ID__) {
        setAvailableVersion(remote.version || 'nueva');
        setUpdateReadyToInstall(true);
        return 'updated';
      }
      return 'latest';
    } catch {
      return 'latest';
    } finally {
      setIsChecking(false);
    }
  }, []);

  // Desktop electron-updater IPC listener
  useEffect(() => {
    const bridge = window.esnupiflowDesktop;
    if (!bridge?.isDesktop) return;

    return bridge.onUpdateStatus((payload) => {
      if (payload.state === 'checking') {
        setIsChecking(true);
      } else if (payload.state === 'available') {
        setIsChecking(false);
        setAvailableVersion(payload.version || 'nueva');
        setDownloadPercent(0);
      } else if (payload.state === 'downloading') {
        setDownloadPercent(payload.percent ?? 0);
      } else if (payload.state === 'downloaded') {
        setIsChecking(false);
        setDownloadPercent(100);
        setAvailableVersion((prev) => payload.version || prev || 'nueva');
        setUpdateReadyToInstall(true);
      } else {
        setIsChecking(false);
      }
    });
  }, []);

  // Web version.json polling + SW controllerchange listener
  useEffect(() => {
    if (isDesktop || !import.meta.env.PROD) return;

    const initialTimer = window.setTimeout(() => {
      void checkForUpdates();
    }, 4000);

    const interval = window.setInterval(() => {
      void checkForUpdates();
    }, CHECK_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, [checkForUpdates, isDesktop]);

  // Web auto-reload smoothly after 4s; desktop waits for user click or installs on quit
  useEffect(() => {
    if (isDesktop || !availableVersion) return;
    const timer = window.setTimeout(() => {
      applyUpdate();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [availableVersion, applyUpdate, isDesktop]);

  return {
    isDesktop,
    currentVersion: __APP_VERSION__,
    availableVersion,
    downloadPercent,
    updateReadyToInstall,
    isChecking,
    updateAvailable: availableVersion !== null,
    checkForUpdates,
    applyUpdate,
  };
}
