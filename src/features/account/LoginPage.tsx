import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t, type MessageKey } from '../../core/i18n';
import { Icon, Logo } from '../../core/ui/Icon';
import { loadPb } from './client';
import { LegalLinks } from '../legal/LegalPage';
import { account, accountEnabled, authError, googleAvailable, login, loginGoogle, register, type AuthErrorCode } from './store';

type Mode = 'login' | 'register';

export function LoginPage() {
  const { route, query } = useLocation();
  // Màn mời tạo tài khoản ở bước bắt đầu mở thẳng tab Tạo tài khoản (?mode=register).
  const [mode, setMode] = useState<Mode>(query.mode === 'register' ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | 'offline'>();
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    if (account.value) route('/account', true);
  }, []);
  useEffect(() => {
    if (!accountEnabled) return;
    // Tải sẵn SDK: nút Google cần gọi popup ngay trong sự kiện bấm.
    void loadPb().catch(() => undefined);
    void googleAvailable().then(setGoogle);
  }, []);

  const done = (r: { needsMerge: boolean }) => route(r.needsMerge ? '/account?merge=1' : '/account', true);
  const fail = (e: unknown) => {
    setBusy(false);
    setError(authError(e));
  };

  const submit = (e: Event) => {
    e.preventDefault();
    if (!navigator.onLine) return setError('offline');
    // Tự kiểm tra (thay cho bong bóng của trình duyệt) để thông báo theo ngôn ngữ của app.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('email');
    if (mode === 'register' && password.length < 8) return setError('weak');
    if (!password) return setError('invalid');
    setError(undefined);
    setBusy(true);
    const p = mode === 'login' ? login(email, password) : register(name, email, password);
    p.then(done, fail);
  };

  const withGoogle = () => {
    if (!navigator.onLine) return setError('offline');
    setError(undefined);
    setBusy(true);
    loginGoogle().then(done, fail);
  };

  const register_ = mode === 'register';
  return (
    <div class="welcome auth">
      <header class="auth-top">
        <a class="btn-icon" href="/settings" aria-label={t('common.close')}>
          <Icon name="close" />
        </a>
      </header>
      <div class="welcome-main auth-main">
        <div class="auth-hero">
          <Logo size={48} />
          <h1 class="welcome-title">{t('auth.title')}</h1>
          <p class="welcome-lead">{t('auth.text')}</p>
        </div>
        {!accountEnabled ? (
          <p class="notice">{t('auth.disabled')}</p>
        ) : (
          <>
            {google && (
              <>
                <button type="button" class="btn btn-outline btn-block auth-google" disabled={busy} onClick={withGoogle}>
                  <span class="auth-g" aria-hidden="true">G</span>
                  {t('auth.google')}
                </button>
                <div class="divider">{t('auth.or')}</div>
              </>
            )}
            <div role="tablist" aria-label={t('auth.mode')} class="segmented segmented-2">
              {(['login', 'register'] as Mode[]).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(undefined); }}>
                  {t(m === 'login' ? 'auth.login' : 'auth.register')}
                </button>
              ))}
            </div>
            <form class="stack-s" onSubmit={submit} noValidate>
              {register_ && (
                <div class="field">
                  <label class="label" for="auth-name">{t('auth.name')}</label>
                  <input id="auth-name" class="input" autocomplete="name" maxLength={100} placeholder={t('auth.namePh')} value={name} onInput={(e) => setName(e.currentTarget.value)} />
                </div>
              )}
              <div class="field">
                <label class="label" for="auth-email">{t('auth.email')}</label>
                <input id="auth-email" class="input" type="email" required autocomplete="email" autoCapitalize="off" spellcheck={false} maxLength={254} placeholder={t('auth.emailPh')} value={email} onInput={(e) => setEmail(e.currentTarget.value)} />
              </div>
              <div class="field">
                <label class="label" for="auth-pw">{t('auth.password')}</label>
                <div class="input-row">
                  {/* Kiểu JSX của Preact tách theo `type`; ép kiểu để đổi qua lại text/password trên cùng một ô. */}
                  <input
                    id="auth-pw" class="input" type={(showPw ? 'text' : 'password') as 'password'} required minLength={register_ ? 8 : 1} maxLength={72}
                    autocomplete={register_ ? 'new-password' : 'current-password'} placeholder={register_ ? t('auth.pwMin') : t('auth.password')}
                    value={password} onInput={(e) => setPassword(e.currentTarget.value)}
                  />
                  <button type="button" class="btn-icon" aria-label={t(showPw ? 'auth.hidePw' : 'auth.showPw')} aria-pressed={showPw} onClick={() => setShowPw(!showPw)}>
                    <Icon name={showPw ? 'eyeOff' : 'eye'} />
                  </button>
                </div>
              </div>
              {error && (
                <span class="field-error" role="alert">
                  {t(error === 'offline' ? 'auth.offline' : (`auth.err.${error}` as MessageKey))}
                </span>
              )}
              <button type="submit" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy}>
                {busy ? t('auth.busy') : t(register_ ? 'auth.create' : 'auth.login')}
              </button>
              {register_ && (
                <p class="choice-meta legal-consent">
                  {t('legal.consentBefore')}
                  <a href="/terms">{t('legal.terms')}</a>
                  {t('legal.consentAnd')}
                  <a href="/privacy">{t('legal.privacy')}</a>
                  {t('legal.consentAfter')}
                </p>
              )}
            </form>
          </>
        )}
      </div>
      <footer class="welcome-foot auth-foot">
        <a class="btn btn-link" href="/">{t('auth.skip')}</a>
        <span class="choice-meta">{t('auth.skipHint')}</span>
        <LegalLinks />
      </footer>
    </div>
  );
}
