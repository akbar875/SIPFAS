import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  ApiClientError,
  loginAdmin,
} from '../../../lib/api-client';

const loginSchema = z.object({
  email: z.string().email('Email tidak valid.'),
  password: z.string().min(8, 'Password minimal 8 karakter.'),
});

type LoginForm = z.infer<typeof loginSchema>;

/** Renders the admin login page. */
export default function AdminLoginPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [otp, setOtp] = useState('');
  const form = useForm<LoginForm>(
    { resolver: zodResolver(loginSchema) },
  );

  /** Submits page data for the caller. */
  async function submit(values: LoginForm) {
    setServerError(null);
    try {
      await loginAdmin(
        values.email,
        values.password,
        otp || undefined,
      );
      window.location.assign('/admin/dashboard');
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === 'ADMIN_MFA_REQUIRED') setMfaRequired(true);
        if (![502, 503, 504].includes(error.status)) {
          setServerError(error.message);
          return;
        }
      }
      setServerError(
        'Layanan masuk SIPFAS sedang tidak tersedia. ' +
          'Coba lagi atau hubungi pengelola sistem.',
      );
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-aside">
        <div className="admin-login-logo">
          <img
            src="/admin/assets/sipfas-wordmark.png"
            alt="SIPFAS"
          />
        </div>
        <div className="admin-login-aside-copy">
          <h1>
            Ruang kerja
            <br />
            untuk tim
            <br />
            pelayanan.
          </h1>
          <p>
            Portal internal untuk memproses laporan dan memantau pekerjaan
            lapangan.
          </p>
        </div>
      </section>

      <section className="admin-login-panel">
        <button
          className="admin-login-close"
          type="button"
          aria-label="Kembali"
          onClick={() => window.location.assign('/')}
        >
          ×
        </button>
        <div className="admin-login-form-wrap">
          <h2>Masuk ke SIPFAS Internal</h2>
          <p className="admin-login-subtitle">
            Gunakan akun internal untuk mengelola laporan SIPFAS.
          </p>
          <form
            className="admin-form"
            onSubmit={form.handleSubmit(submit)}
          >
            <div className="admin-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                placeholder="nama@email.com"
                autoComplete="username"
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <span className="admin-error">
                  {form.formState.errors.email.message}
                </span>
              )}
            </div>
            <div className="admin-field">
              <label htmlFor="password">Password</label>
              <div className="admin-password-input-wrap">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  {...form.register('password')}
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  aria-label={
                    showPassword
                      ? 'Sembunyikan password'
                      : 'Tampilkan password'
                  }
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(
                    (visible) => !visible,
                  )}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {showPassword ? (
                      <>
                        <path
                          d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r="3"
                        />
                      </>
                    ) : (
                      <>
                        <path d="M3 3l18 18" />
                        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path
                          d={
                            'M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 ' +
                            '7a15.8 15.8 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 ' +
                            '12s3.6 7 10 7a10.5 10.5 0 0 0 4-.8'
                          }
                        />
                      </>
                    )}
                  </svg>
                </button>
              </div>
              {form.formState.errors.password && (
                <span className="admin-error">
                  {form.formState.errors.password.message}
                </span>
              )}
            </div>
            {mfaRequired && (
              <div className="admin-field">
                <label htmlFor="otp">Kode autentikator</label>
                <input
                  id="otp"
                  value={otp}
                  onChange={(event) =>
                    setOtp(
                      event.target.value.replace(/\D/g, '').slice(0, 6),
                    )
                  }
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  minLength={6}
                  maxLength={6}
                  required
                />
                <small>
                  Masukkan kode 6 angka dari aplikasi autentikator Anda.
                </small>
              </div>
            )}
            {serverError && (
              <p
                className="admin-error"
                role="alert"
              >
                {serverError}
              </p>
            )}
            <div className="admin-login-submit-row">
              <button
                className="admin-button admin-button-primary"
                type="submit"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting
                  ? 'Memeriksa...'
                  : 'Masuk'}
              </button>
            </div>
          </form>
          <p className="admin-forgot">
            Lupa password? Hubungi admin instansi untuk pemulihan akun.
          </p>
        </div>
      </section>
    </main>
  );
}
