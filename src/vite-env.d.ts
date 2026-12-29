/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __APP_BUILD_ID__: string;

interface DesktopUpdateStatusPayload {
  state: 'checking' | 'available' | 'downloading' | 'downloaded' | 'not-available' | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

interface EsnupiflowDesktopBridge {
  isDesktop: boolean;
  platform: string;
  checkForUpdates: () => Promise<{ state: string; version?: string; message?: string }>;
  installUpdate: () => Promise<void>;
  onUpdateStatus: (callback: (payload: DesktopUpdateStatusPayload) => void) => () => void;
}

interface Window {
  esnupiflowDesktop?: EsnupiflowDesktopBridge;
}
