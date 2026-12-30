import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface VersionPayload {
  buildId?: string;
  builtAt?: string;
  commit?: string | null;
}

const POLL_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes
const SW_CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const AUTO_RELOAD_SECONDS = 6;
const RELOAD_GUARD_KEY = 'resortcare_reloaded_build';

export interface AutoUpdateState {
  updateAvailable: boolean;
  updating: boolean;
  latestCommit: string | null;
  countdown: number | null;
  checking: boolean;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  checkNow: () => Promise<boolean>;
}

export function useAutoUpdate(): AutoUpdateState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [latestBuildId, setLatestBuildId] = useState<string | null>(null);
  const [latestCommit, setLatestCommit] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);

  const dismissedBuildRef = useRef<string | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';

  const triggerUpdateDetected = useCallback((nextBuildId: string, commit: string | null = null) => {
    if (dismissedBuildRef.current === nextBuildId) return;
    try {
      if (sessionStorage.getItem(RELOAD_GUARD_KEY) === nextBuildId) {
        return;
      }
    } catch {
      // sessionStorage may be unavailable in restricted contexts
    }
    setLatestBuildId(nextBuildId);
    setLatestCommit(commit);
    setUpdateAvailable(true);
    setCountdown((prev) => (prev === null ? AUTO_RELOAD_SECONDS : prev));
  }, []);

  const checkVersionJson = useCallback(async (): Promise<boolean> => {
    if (currentBuildId === 'dev') return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return false;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return false;
      const data = (await res.json()) as VersionPayload;
      if (data.buildId && data.buildId !== currentBuildId) {
        triggerUpdateDetected(data.buildId, data.commit || null);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [currentBuildId, triggerUpdateDetected]);

  const checkNow = useCallback(async (): Promise<boolean> => {
    setChecking(true);
    try {
      const reg = swRegRef.current;
      if (reg && navigator.onLine) {
        reg.update().catch(() => {
          // ignore transient network errors
        });
      }
      return await checkVersionJson();
    } finally {
      setChecking(false);
    }
  }, [checkVersionJson]);

  const applyUpdate = useCallback(async () => {
    if (updating) return;
    setUpdating(true);
    setCountdown(null);
    if (latestBuildId) {
      try {
        sessionStorage.setItem(RELOAD_GUARD_KEY, latestBuildId);
      } catch {
        // ignore storage errors
      }
    }
    try {
      if (updateSWRef.current) {
        await updateSWRef.current(false);
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // proceed to hard reload anyway
    }
    window.location.reload();
  }, [latestBuildId, updating]);

  const dismissUpdate = useCallback(() => {
    if (latestBuildId) {
      dismissedBuildRef.current = latestBuildId;
    }
    setCountdown(null);
    setUpdateAvailable(false);
  }, [latestBuildId]);

  // Register Service Worker & periodically check for updates
  useEffect(() => {
    if (currentBuildId === 'dev') return;
    let swTimer: number | undefined;
    let versionTimer: number | undefined;

    try {
      updateSWRef.current = registerSW({
        immediate: true,
        onNeedRefresh() {
          triggerUpdateDetected(`sw-${Date.now().toString(36)}`);
        },
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          swRegRef.current = registration;
          swTimer = window.setInterval(() => {
            if (navigator.onLine) {
              registration.update().catch(() => {
                // ignore offline/transient errors
              });
            }
          }, SW_CHECK_INTERVAL_MS);
        },
      });
    } catch {
      // SW registration may fail in unsupported contexts; version.json polling still works
    }

    // Initial version check shortly after mount + interval polling
    const bootTimer = window.setTimeout(() => {
      void checkVersionJson();
    }, 8000);
    versionTimer = window.setInterval(() => {
      void checkVersionJson();
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkNow();
      }
    };
    const onOnline = () => {
      void checkNow();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearTimeout(bootTimer);
      if (swTimer) window.clearInterval(swTimer);
      if (versionTimer) window.clearInterval(versionTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [currentBuildId, checkVersionJson, checkNow, triggerUpdateDetected]);

  // Countdown to auto-reload when a new build is detected
  useEffect(() => {
    if (!updateAvailable || countdown === null || updating) return;
    if (countdown <= 0) {
      void applyUpdate();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [updateAvailable, countdown, updating, applyUpdate]);

  return {
    updateAvailable,
    updating,
    latestCommit,
    countdown,
    checking,
    applyUpdate,
    dismissUpdate,
    checkNow,
  };
}
