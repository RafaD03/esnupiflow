import { useCallback, useEffect, useState } from 'react';

interface RemoteVersionManifest {
  version: string;
  semver?: string;
  buildId: string;
}

export interface AppUpdateState {
  currentVersion: string;
  availableVersion: string | null;
  isChecking: boolean;
  updateAvailable: boolean;
  checkForUpdates: () => Promise<'updated' | 'latest' | 'dev'>;
  applyUpdate: () => void;
}

const CHECK_INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes

export function useAppUpdater(): AppUpdateState {
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const applyUpdate = useCallback(() => {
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
        return 'updated';
      }
      return 'latest';
    } catch {
      return 'latest';
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    // Check shortly after launch
    const initialTimer = window.setTimeout(() => {
      void checkForUpdates();
    }, 4000);

    // Periodic check while open
    const interval = window.setInterval(() => {
      void checkForUpdates();
    }, CHECK_INTERVAL_MS);

    // Check whenever user switches back to the tab/PWA
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Reload automatically if a new Service Worker takes control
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
  }, [checkForUpdates]);

  // Auto-apply update smoothly after 4 seconds once detected so users are always on the latest version
  useEffect(() => {
    if (!availableVersion) return;
    const timer = window.setTimeout(() => {
      applyUpdate();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [availableVersion, applyUpdate]);

  return {
    currentVersion: __APP_VERSION__,
    availableVersion,
    isChecking,
    updateAvailable: availableVersion !== null,
    checkForUpdates,
    applyUpdate,
  };
}
