import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaContextValue {
  isOnline: boolean;
  isStandalone: boolean;
  canInstall: boolean;
  installOutcome: 'accepted' | 'dismissed' | null;
  updateReady: boolean;
  promptInstall: () => Promise<void>;
  applyUpdate: () => void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

const UPDATE_TOAST_ID = 'anlm-nexus-update';
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const inStandaloneWindow =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches === true;
  return iosStandalone || inStandaloneWindow;
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [isStandalone, setIsStandalone] = useState(detectStandalone);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installOutcome, setInstallOutcome] = useState<'accepted' | 'dismissed' | null>(null);
  const [updateReady, setUpdateReady] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const applyingUpdateRef = useRef(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    if (!media) return;
    const handleChange = () => setIsStandalone(detectStandalone());
    media.addEventListener?.('change', handleChange);
    return () => media.removeEventListener?.('change', handleChange);
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallEvent(null);
      setInstallOutcome('accepted');
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      setInstallOutcome(choice.outcome);
      if (choice.outcome === 'accepted') setInstallEvent(null);
    } catch {
      setInstallEvent(null);
    }
  }, [installEvent]);

  const applyUpdate = useCallback(() => {
    const waiting = registrationRef.current?.waiting;
    if (!waiting) {
      window.location.reload();
      return;
    }
    applyingUpdateRef.current = true;
    waiting.postMessage('SKIP_WAITING');
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    let checkInterval: ReturnType<typeof setInterval> | undefined;
    let registration: ServiceWorkerRegistration | null = null;

    const handleControllerChange = () => {
      if (applyingUpdateRef.current) {
        applyingUpdateRef.current = false;
        window.location.reload();
      }
    };

    const announceUpdate = () => {
      setUpdateReady(true);
      toast.info('A new version of ANLM NEXUS is ready.', {
        id: UPDATE_TOAST_ID,
        description: 'Reload to finish updating the app.',
        duration: Infinity,
        action: { label: 'Reload', onClick: () => applyUpdate() },
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        registration?.update().catch(() => undefined);
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registered) => {
        registration = registered;
        registrationRef.current = registered;

        if (registered.waiting && navigator.serviceWorker.controller) announceUpdate();

        registered.addEventListener('updatefound', () => {
          const worker = registered.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              announceUpdate();
            }
          });
        });

        document.addEventListener('visibilitychange', handleVisibility);
        checkInterval = setInterval(() => {
          if (navigator.onLine) registered.update().catch(() => undefined);
        }, UPDATE_CHECK_INTERVAL_MS);
      })
      .catch((error: unknown) => {
        console.warn('Service worker registration failed', error);
      });

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (checkInterval) clearInterval(checkInterval);
    };
  }, [applyUpdate]);

  const value = useMemo<PwaContextValue>(
    () => ({
      isOnline,
      isStandalone,
      canInstall: Boolean(installEvent),
      installOutcome,
      updateReady,
      promptInstall,
      applyUpdate,
    }),
    [isOnline, isStandalone, installEvent, installOutcome, updateReady, promptInstall, applyUpdate],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const context = useContext(PwaContext);
  if (!context) throw new Error('usePwa must be used within PwaProvider');
  return context;
}
