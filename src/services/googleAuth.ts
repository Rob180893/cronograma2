import {
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { auth } from './firebaseClient';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];

const calendarProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => calendarProvider.addScope(scope));

const accountProvider = new GoogleAuthProvider();

let isSigningIn = false;
// Access token is cached strictly in memory (never in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

export interface GoogleAuthEnvStatus {
  supported: boolean;
  code?: 'file' | 'webview';
  reason?: string;
}

export const getGoogleAuthEnvironmentStatus = (): GoogleAuthEnvStatus => {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'Ambiente sem navegador.' };
  }

  if (window.location.protocol === 'file:') {
    return {
      supported: false,
      code: 'file',
      reason:
        'O login direto com o Google não funciona ao abrir o arquivo HTML direto do aparelho (file://). Acesse o aplicativo pelo link web para entrar com sua conta.',
    };
  }

  const win = window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean };
    AndroidImmersive?: unknown;
  };
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isCapacitorNative = Boolean(win.Capacitor?.isNativePlatform?.() || win.AndroidImmersive);
  const isAndroidWebView = /; wv\)/i.test(ua) && /android/i.test(ua);

  if (isCapacitorNative || isAndroidWebView) {
    return {
      supported: false,
      code: 'webview',
      reason:
        'O Google bloqueia a janela pop-up de login dentro do aplicativo Android (APK). Para usar login e sincronização na nuvem no celular, abra o link web pelo navegador.',
    };
  }

  return { supported: true };
};

function mapFirebaseAuthError(err: unknown, contextLabel = 'Google'): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return new Error(
      `O domínio${host ? ` "${host}"` : ''} ainda não está autorizado no Firebase para login com ${contextLabel}. Adicione-o em Firebase Authentication > Settings > Authorized domains.`
    );
  }
  if (code === 'auth/popup-blocked') {
    return new Error(
      `O navegador bloqueou a janela de login do ${contextLabel}. Libere os pop-ups deste site e tente novamente.`
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error(`O login com o ${contextLabel} foi cancelado antes de concluir.`);
  }
  if (code === 'auth/network-request-failed') {
    return new Error(`Sem conexão com a internet para entrar com o ${contextLabel}.`);
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return new Error(
      `Login por pop-up não suportado neste ambiente. Acesse pelo navegador web.`
    );
  }
  return err instanceof Error
    ? err
    : new Error(`Não foi possível entrar com o ${contextLabel}.`);
}

export const accountSignIn = async (): Promise<User> => {
  const envStatus = getGoogleAuthEnvironmentStatus();
  if (!envStatus.supported) {
    throw new Error(
      envStatus.reason || 'Login com Google indisponível neste ambiente.'
    );
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, accountProvider);
    return result.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Google');
  } finally {
    isSigningIn = false;
  }
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  const envStatus = getGoogleAuthEnvironmentStatus();
  if (!envStatus.supported) {
    throw new Error(
      envStatus.reason || 'Login direto indisponível neste ambiente. Use a exportação .ics.'
    );
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, calendarProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google Calendar.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Google Calendar');
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const googleLogout = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};
