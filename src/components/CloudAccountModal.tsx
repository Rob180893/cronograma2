import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudAlert,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LogOut,
  MailCheck,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { CloudSyncStatus } from '../services/cloudSync';
import {
  getGoogleAuthEnvironmentStatus,
  hasPasswordProvider,
} from '../services/googleAuth';

interface CloudAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  syncStatus: CloudSyncStatus;
  lastSyncTime: string | null;
  syncError: string | null;
  isSigningIn: boolean;
  schedulesCount: number;
  onSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void> | void;
  onEmailSignUp: (email: string, password: string, displayName: string) => Promise<void> | void;
  onPasswordReset: (email: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onLinkPassword: (password: string) => Promise<void>;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export const CloudAccountModal: React.FC<CloudAccountModalProps> = ({
  isOpen,
  onClose,
  user,
  syncStatus,
  lastSyncTime,
  syncError,
  isSigningIn,
  schedulesCount,
  onSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onResendVerification,
  onRefreshVerification,
  onLinkPassword,
  onSignOut,
  onSyncNow,
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [linkPasswordInput, setLinkPasswordInput] = useState('');
  const [showLinkPassword, setShowLinkPassword] = useState(false);
  const [isLinkingPassword, setIsLinkingPassword] = useState(false);
  const [passwordLinkedDone, setPasswordLinkedDone] = useState(false);
  const [isCheckingVerify, setIsCheckingVerify] = useState(false);

  if (!isOpen) return null;

  const envStatus = getGoogleAuthEnvironmentStatus();
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Sua conta';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const formattedLastSync = lastSyncTime
    ? new Date(lastSyncTime).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const userHasPassword = hasPasswordProvider(user);

  const handleSubmitEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoBanner(null);
    if (authMode === 'signup') {
      await onEmailSignUp(emailInput, passwordInput, nameInput);
    } else {
      await onEmailSignIn(emailInput, passwordInput);
    }
  };

  const handleResetPasswordClick = async () => {
    setInfoBanner(null);
    try {
      await onPasswordReset(emailInput);
      setInfoBanner(
        `Enviamos um link para definir ou redefinir a senha para ${emailInput.trim()}. Verifique sua caixa de entrada e o spam.`
      );
    } catch {
      // Error is surfaced through syncError
    }
  };

  const handleLinkPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoBanner(null);
    setIsLinkingPassword(true);
    try {
      await onLinkPassword(linkPasswordInput);
      setLinkPasswordInput('');
      setPasswordLinkedDone(true);
      setInfoBanner(
        'Senha salva na conta! Agora você pode entrar com seu e-mail e essa senha também pelo APK ou HTML.'
      );
    } catch {
      // Error is surfaced through syncError
    } finally {
      setIsLinkingPassword(false);
    }
  };

  const handleCheckVerified = async () => {
    setInfoBanner(null);
    setIsCheckingVerify(true);
    try {
      await onRefreshVerification();
    } finally {
      setIsCheckingVerify(false);
    }
  };

  const handleResendVerify = async () => {
    setInfoBanner(null);
    try {
      await onResendVerification();
      setInfoBanner(
        `Novo link de confirmação enviado para ${user?.email || 'seu e-mail'}.`
      );
    } catch {
      // Error is surfaced through syncError
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-account-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h2
              id="cloud-account-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Conta e Acesso na Nuvem
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de conta"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {syncError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {syncError}
            </div>
          )}

          {infoBanner && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              {infoBanner}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              {envStatus.supported ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-center dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                    Acesse seus cronogramas de qualquer lugar
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Entre gratuitamente com sua conta Google ou use e-mail e senha para sincronizar
                    entre celular, computador, APK e HTML.
                  </p>

                  <div className="mt-3.5 flex justify-center">
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={isSigningIn}
                      className="gsi-material-button"
                    >
                      <div className="gsi-material-button-state" />
                      <div className="gsi-material-button-content-wrapper">
                        <div className="gsi-material-button-icon">
                          <svg
                            version="1.1"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 48 48"
                            style={{ display: 'block' }}
                          >
                            <path
                              fill="#EA4335"
                              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                            />
                            <path
                              fill="#4285F4"
                              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                            />
                            <path
                              fill="#34A853"
                              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                            />
                          </svg>
                        </div>
                        <span className="gsi-material-button-contents">
                          {isSigningIn ? 'Entrando...' : 'Entrar com Google'}
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-sky-200 bg-sky-50/75 p-3.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <p className="leading-relaxed">{envStatus.reason}</p>
                  </div>
                </div>
              )}

              {/* Email & Password Form (Works on APK, HTML, and Web) */}
              <form
                onSubmit={handleSubmitEmailAuth}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signin');
                      setInfoBanner(null);
                    }}
                    className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      authMode === 'signin'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Entrar com e-mail
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setInfoBanner(null);
                    }}
                    className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      authMode === 'signup'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Criar conta
                  </button>
                </div>

                {authMode === 'signup' && (
                  <div>
                    <label
                      htmlFor="cloud-auth-name"
                      className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      Seu nome (opcional)
                    </label>
                    <input
                      id="cloud-auth-name"
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Ex.: Roberto"
                      maxLength={80}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="cloud-auth-email"
                    className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                  >
                    E-mail
                  </label>
                  <input
                    id="cloud-auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="seuemail@gmail.com"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cloud-auth-password"
                    className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                  >
                    Senha
                  </label>
                  <div className="relative">
                    <input
                      id="cloud-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-2 text-xs font-semibold text-white shadow-xs hover:from-sky-600 hover:to-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSigningIn
                    ? 'Conectando...'
                    : authMode === 'signup'
                      ? 'Criar conta e sincronizar'
                      : 'Entrar e sincronizar'}
                </button>

                {authMode === 'signin' && (
                  <div className="flex items-center justify-between pt-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={handleResetPasswordClick}
                      className="font-medium text-sky-600 hover:underline dark:text-sky-400 cursor-pointer"
                    >
                      Esqueci ou quero criar minha senha
                    </button>
                  </div>
                )}
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Signed-in User Card */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                      {initials || 'AA'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {displayName}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {user.email}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-rose-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sair</span>
                </button>
              </div>

              {!user.emailVerified ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-3 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-100">
                  <div className="flex items-start gap-2.5">
                    <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1">
                      <div className="font-semibold">
                        Confirme seu e-mail para liberar a sincronização
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90">
                        Enviamos um link de confirmação para <strong>{user.email}</strong>. Abra
                        seu e-mail (confira também o spam), clique no link e toque no botão abaixo.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCheckVerified}
                      disabled={isCheckingVerify}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
                    >
                      {isCheckingVerify ? 'Verificando...' : 'Já confirmei meu e-mail'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResendVerify}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200 cursor-pointer"
                    >
                      Reenviar e-mail
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Sync Status Box */}
                  <div
                    className={`rounded-xl border p-3.5 text-xs ${
                      syncStatus === 'error'
                        ? 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200'
                        : syncStatus === 'syncing'
                          ? 'border-sky-200 bg-sky-50/70 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200'
                          : 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {syncStatus === 'error' ? (
                        <CloudAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      ) : syncStatus === 'syncing' ? (
                        <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-sky-600 dark:text-sky-400" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="font-semibold">
                          {syncStatus === 'error'
                            ? 'Falha temporária na sincronização'
                            : syncStatus === 'syncing'
                              ? 'Sincronizando com a nuvem...'
                              : 'Sincronizado na nuvem'}
                        </div>
                        <p className="text-[11px] opacity-85 leading-relaxed">
                          {schedulesCount} cronograma(s) vinculados à sua conta. Basta entrar com
                          este mesmo login em outro aparelho para acessar tudo.
                        </p>
                        {formattedLastSync && (
                          <p className="font-mono-tabular text-[11px] opacity-75">
                            Última atualização: {formattedLastSync}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Link Password for APK / HTML */}
                  {!userHasPassword && !passwordLinkedDone && user.email && (
                    <form
                      onSubmit={handleLinkPasswordSubmit}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-950/40"
                    >
                      <div className="flex items-start gap-2">
                        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            Entrar nesta conta pelo APK ou HTML
                          </div>
                          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                            Defina uma senha para acessar seus {schedulesCount} cronograma(s)
                            também pelo aplicativo Android (APK) ou arquivo HTML.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showLinkPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={linkPasswordInput}
                            onChange={(e) => setLinkPasswordInput(e.target.value)}
                            placeholder="Crie uma senha (mín. 6 dígitos)"
                            className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-2.5 pr-8 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLinkPassword((p) => !p)}
                            aria-label={showLinkPassword ? 'Ocultar senha' : 'Mostrar senha'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            {showLinkPassword ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <button
                          type="submit"
                          disabled={isLinkingPassword}
                          className="h-8 shrink-0 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                        >
                          {isLinkingPassword ? 'Salvando...' : 'Salvar senha'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={onSyncNow}
                      disabled={syncStatus === 'syncing'}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Sincronizar agora</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
