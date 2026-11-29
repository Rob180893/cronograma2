interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      StatusBar?: {
        hide?: () => Promise<void>;
        show?: () => Promise<void>;
      };
    };
  };
  AndroidImmersive?: {
    setImmersive?: (enabled: boolean) => void;
  };
}

export function enterImmersiveMode(): void {
  if (typeof window === 'undefined') return;
  const win = window as CapacitorWindow;

  try {
    win.AndroidImmersive?.setImmersive?.(true);
  } catch {
    // ignore bridge errors
  }

  try {
    void win.Capacitor?.Plugins?.StatusBar?.hide?.();
  } catch {
    // ignore plugin errors
  }

  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      } else if (el.webkitRequestFullscreen) {
        void el.webkitRequestFullscreen();
      }
    }
  } catch {
    // ignore browser fullscreen restrictions
  }
}

export function exitImmersiveMode(): void {
  if (typeof window === 'undefined') return;
  const win = window as CapacitorWindow;

  try {
    win.AndroidImmersive?.setImmersive?.(false);
  } catch {
    // ignore bridge errors
  }

  try {
    void win.Capacitor?.Plugins?.StatusBar?.show?.();
  } catch {
    // ignore plugin errors
  }

  try {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    } else if (doc.webkitExitFullscreen) {
      void doc.webkitExitFullscreen();
    }
  } catch {
    // ignore
  }
}
