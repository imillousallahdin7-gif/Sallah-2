export const ADMIN_PASSWORD = "123123";

import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { ArabesquePattern } from '../ArabesqueMotifs';
import { Logo } from '../Logo';

const ADMIN_SESSION_KEY = 'maison_parfums_admin_auth';
const ADMIN_ATTEMPTS_KEY = 'maison_parfums_admin_attempts';
const ADMIN_LOCK_KEY = 'maison_parfums_admin_lock_until';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export function hasAdminSession(): boolean {
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function openAdminSession(): void {
  try {
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    window.sessionStorage.removeItem(ADMIN_ATTEMPTS_KEY);
    window.sessionStorage.removeItem(ADMIN_LOCK_KEY);
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

export function closeAdminSession(): void {
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

function readStoredLockUntil(): number {
  try {
    const raw = window.sessionStorage.getItem(ADMIN_LOCK_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > Date.now() ? parsed : 0;
  } catch {
    return 0;
  }
}

function readStoredAttempts(): number {
  try {
    const raw = window.sessionStorage.getItem(ADMIN_ATTEMPTS_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

interface AdminLoginScreenProps {
  onAuthenticated: () => void;
}

export function AdminLoginScreen({ onAuthenticated }: AdminLoginScreenProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [failedAttempts, setFailedAttempts] = useState<number>(() => readStoredAttempts());
  const [lockUntil, setLockUntil] = useState<number>(() => readStoredLockUntil());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const remainingMs = Math.max(0, lockUntil - nowMs);
  const isLocked = remainingMs > 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);

  useEffect(() => {
    if (!isLocked) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockUntil) {
        setLockUntil(0);
        setFailedAttempts(0);
        try {
          window.sessionStorage.removeItem(ADMIN_LOCK_KEY);
          window.sessionStorage.removeItem(ADMIN_ATTEMPTS_KEY);
        } catch {
          // Ignore storage restrictions
        }
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [isLocked, lockUntil]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (lockUntil > Date.now()) {
      setNowMs(Date.now());
      return;
    }

    if (password === ADMIN_PASSWORD) {
      openAdminSession();
      setErrorMessage('');
      setFailedAttempts(0);
      setLockUntil(0);
      onAuthenticated();
      return;
    }

    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    setErrorMessage('Mot de passe incorrect');

    try {
      window.sessionStorage.setItem(ADMIN_ATTEMPTS_KEY, String(nextAttempts));
    } catch {
      // Ignore storage restrictions
    }

    if (nextAttempts >= MAX_ATTEMPTS) {
      const nextLockUntil = Date.now() + LOCKOUT_MS;
      setLockUntil(nextLockUntil);
      setNowMs(Date.now());
      try {
        window.sessionStorage.setItem(ADMIN_LOCK_KEY, String(nextLockUntil));
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  return (
    <div
      dir="ltr"
      lang="fr"
      className="relative flex min-h-screen items-center justify-center bg-[#F8F6F2] px-4 py-10 text-[#120D0A]"
    >
      <ArabesquePattern opacity={0.035} />

      <div className="relative w-full max-w-md rounded-[24px] border border-[rgba(18,13,10,0.10)] bg-white p-8 sm:p-10 soft-shadow">
        <div className="flex justify-center">
          <Logo lang="fr" tone="ink" variant="lockup" />
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-sm font-medium text-[#120D0A]"
            >
              Mot de passe
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                autoFocus
                autoComplete="current-password"
                className="h-12 w-full rounded-[12px] border border-[rgba(18,13,10,0.16)] bg-[#F8F6F2]/40 ps-4 pe-12 text-sm text-[#120D0A] focus:border-[#C9A44C] focus:bg-white focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute inset-y-0 end-0 inline-flex w-11 items-center justify-center rounded-e-[12px] text-[#6B615A] hover:text-[#120D0A] transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {(errorMessage || isLocked) && (
              <p role="alert" className="mt-2 text-xs font-medium text-[#B42318]">
                {isLocked
                  ? `Mot de passe incorrect (${remainingSeconds}s)`
                  : errorMessage}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLocked}
            className="btn-glow-gold flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#C9A44C] px-5 py-3 text-sm font-semibold text-[#120D0A] disabled:cursor-not-allowed disabled:opacity-45 active:scale-[0.98]"
          >
            Entrer
          </button>
        </form>
      </div>
    </div>
  );
}
