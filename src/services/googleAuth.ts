import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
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
        'O login direto com janela do Google não funciona em arquivo HTML local (file://). Use seu e-mail e senha abaixo para sincronizar.',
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
        'No aplicativo Android (APK), o Google bloqueia a janela pop-up automática. Entre abaixo usando seu e-mail e senha.',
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
    return new Error(`Sem conexão com a internet para conectar sua conta.`);
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return new Error(
      `Login por pop-up não suportado neste ambiente. Use e-mail e senha.`
    );
  }
  if (
    code === 'auth/operation-not-allowed' ||
    rawMsg.includes('PASSWORD_LOGIN_DISABLED') ||
    rawMsg.includes('OPERATION_NOT_ALLOWED')
  ) {
    return new Error(
      'O login por e-mail e senha ainda não foi ativado no Firebase Console do projeto "quadro" (Authentication → Método de login → E-mail/senha).'
    );
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new Error('E-mail ou senha incorretos.');
  }
  if (code === 'auth/invalid-email') {
    return new Error('Digite um endereço de e-mail válido.');
  }
  if (code === 'auth/email-already-in-use') {
    return new Error(
      'Este e-mail já tem uma conta. Use "Entrar" com sua senha ou clique em "Esqueci ou criar senha".'
    );
  }
  if (code === 'auth/weak-password') {
    return new Error('A senha precisa ter pelo menos 6 caracteres.');
  }
  if (code === 'auth/too-many-requests') {
    return new Error(
      'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.'
    );
  }
  if (code === 'auth/requires-recent-login') {
    return new Error(
      'Por segurança, clique em "Sair" e entre novamente com o Google antes de definir uma senha.'
    );
  }
  if (code === 'auth/provider-already-linked') {
    return new Error('Sua conta já possui uma senha configurada.');
  }
  return err instanceof Error
    ? err
    : new Error(`Não foi possível entrar com o ${contextLabel}.`);
}

export const hasPasswordProvider = (user: User | null): boolean => {
  return Boolean(user?.providerData?.some((p) => p.providerId === 'password'));
};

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

export const emailSignIn = async (email: string, password: string): Promise<User> => {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Preencha seu e-mail e sua senha.');
  }
  try {
    isSigningIn = true;
    const result = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return result.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'E-mail');
  } finally {
    isSigningIn = false;
  }
};

export const emailSignUp = async (
  email: string,
  password: string,
  displayName?: string
): Promise<User> => {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Preencha seu e-mail e crie uma senha com pelo menos 6 caracteres.');
  }
  try {
    isSigningIn = true;
    const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const cleanName = displayName?.trim().slice(0, 120);
    if (cleanName) {
      await updateProfile(result.user, { displayName: cleanName });
    }
    if (!result.user.emailVerified) {
      await sendEmailVerification(result.user);
    }
    return result.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'E-mail');
  } finally {
    isSigningIn = false;
  }
};

export const resendAccountVerification = async (): Promise<void> => {
  if (!auth.currentUser) {
    throw new Error('Nenhuma conta conectada no momento.');
  }
  try {
    await sendEmailVerification(auth.currentUser);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Verificação');
  }
};

export const refreshCurrentUser = async (): Promise<User | null> => {
  if (!auth.currentUser) return null;
  try {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    return auth.currentUser;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Conta');
  }
};

export const sendAccountPasswordReset = async (email: string): Promise<void> => {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Digite seu e-mail no campo acima antes de solicitar o link de senha.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'E-mail');
  }
};

export const linkPasswordToCurrentAccount = async (password: string): Promise<User> => {
  const current = auth.currentUser;
  if (!current || !current.email) {
    throw new Error('Entre com sua conta Google primeiro para vincular uma senha.');
  }
  if (!password || password.length < 6) {
    throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  }
  try {
    const credential = EmailAuthProvider.credential(current.email, password);
    const result = await linkWithCredential(current, credential);
    return result.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Senha');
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
