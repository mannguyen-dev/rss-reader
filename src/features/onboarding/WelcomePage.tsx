import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t, type MessageKey } from '../../core/i18n';
import { prefs, setPref, type Lang } from '../../core/prefs';
import { Icon, Logo } from '../../core/ui/Icon';
import { showToast } from '../../core/ui/toast';
import { OpmlFileButton } from '../feeds/FeedsPage';
import { addChosen, addFromInput, refreshAllFeeds, setOnboarded } from '../feeds/store';
import { addResultError, FeedAvatar } from '../feeds/parts';
import { LegalLinks } from '../legal/LegalPage';
import { SUGGESTIONS, type SuggestionCat } from './suggestions';
import { SyncInvite } from './SyncInvite';
import { account, accountEnabled } from '../account/store';

const CATS: SuggestionCat[] = ['vn', 'world', 'tech', 'media'];

interface AddedFeed {
  title: string;
  url: string;
}

export function WelcomePage() {
  const { route } = useLocation();
  const [cat, setCat] = useState<SuggestionCat>('vn');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [url, setUrl] = useState('');
  // Nguồn đã thêm bằng URL: hiện ngay dưới ô nhập và tính vào nút Bắt đầu đọc.
  const [added, setAdded] = useState<AddedFeed[]>([]);
  const [error, setError] = useState<string>();
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  // Bước 2: mời tạo tài khoản để đồng bộ (chỉ khi máy chủ tài khoản bật và chưa đăng nhập).
  const [invite, setInvite] = useState(false);

  const start = async () => {
    await setOnboarded();
    route('/');
  };
  // Đã thêm nguồn xong: mời tạo tài khoản trước khi vào app. "Bỏ qua" thì vào thẳng, không mời.
  const finish = async () => {
    await setOnboarded();
    if (accountEnabled && !account.value) setInvite(true);
    else route('/');
  };

  /** Thêm URL trong ô nhập. true = đã thêm (hoặc đã có sẵn), false = lỗi (đã hiện lỗi dưới ô). */
  const submitUrl = async (): Promise<boolean> => {
    setError(undefined);
    setProgress({ done: 0, total: 1 });
    let r = await addFromInput(url);
    // Trang có nhiều feed: lấy feed đầu (người dùng đổi được sau trong Quản lý nguồn).
    if (r.type === 'choose') r = r.candidates[0] ? await addChosen(r.candidates[0].url) : { type: 'error', error: 'not-feed' };
    setProgress(undefined);
    if (r.type === 'added' || r.type === 'exists') {
      showToast(r.type === 'added' ? t('add.added', { title: r.feed.title, n: r.newArticles }) : t('add.exists', { title: r.feed.title }));
      const feed = { title: r.feed.title, url: r.feed.url };
      setAdded((list) => (list.some((f) => f.url === feed.url) ? list : [...list, feed]));
      setUrl('');
      return true;
    }
    setError(addResultError(r));
    return false;
  };

  const addUrl = async (e: Event) => {
    e.preventDefault();
    await submitUrl();
  };

  const addPicked = async () => {
    const urls = [...picked];
    setProgress({ done: 0, total: urls.length });
    let done = 0;
    // Thêm tuần tự 3 luồng: nhanh hơn từng cái, không dồn quá nhiều request lên proxy.
    const queue = [...urls];
    await Promise.all(
      Array.from({ length: Math.min(3, queue.length) }, async () => {
        for (let u = queue.shift(); u; u = queue.shift()) {
          await addChosen(u);
          setProgress({ done: ++done, total: urls.length });
        }
      })
    );
    await finish();
  };

  // Nút Bắt đầu đọc: URL còn trong ô (chưa bấm Thêm) cũng được thêm, lỗi thì dừng lại cho người dùng sửa.
  const pendingUrl = url.trim() ? 1 : 0;
  const total = picked.size + added.filter((f) => !picked.has(f.url)).length + pendingUrl;
  const startReading = async () => {
    if (pendingUrl && !(await submitUrl())) return;
    await addPicked();
  };

  const toggle = (u: string) => {
    const next = new Set(picked);
    if (next.has(u)) next.delete(u);
    else next.add(u);
    setPicked(next);
  };

  if (invite) {
    return <SyncInvite onCreate={() => route('/login?mode=register')} onLogin={() => route('/login')} onLater={() => route('/')} />;
  }

  return (
    <div class="welcome">
      <div class="welcome-main">
        <div class="welcome-top">
          <Logo size={36} />
          <span class="welcome-brand">RSS Reader</span>
          <div role="radiogroup" aria-label={t('lang.label')} class="segmented segmented-small">
            {(['vi', 'en'] as Lang[]).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={prefs.value.lang === l} onClick={() => setPref('lang', l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h1 class="welcome-title">{t('app.tagline')}</h1>
          <p class="welcome-lead">{t('welcome.lead')}</p>
        </div>

        <form class="stack-s" onSubmit={addUrl}>
          <label class="label" for="welcome-url">
            {t('welcome.urlLabel')}
          </label>
          <div class="input-row">
            <input id="welcome-url" class="input" type="text" inputMode="url" autoCapitalize="off" spellcheck={false} required placeholder={t('add.placeholder')} value={url} aria-invalid={!!error} onInput={(e) => setUrl(e.currentTarget.value)} />
            <button type="submit" class="btn btn-dark" disabled={!url.trim() || !!progress}>
              {t('welcome.add')}
            </button>
          </div>
          {error && (
            <span class="field-error" role="alert">
              {error}
            </span>
          )}
          {added.length > 0 && (
            <ul class="stack-xs welcome-added" aria-label={t('welcome.addedList')}>
              {added.map((f) => (
                <li key={f.url} class="choice is-added">
                  <FeedAvatar feed={f} size={36} />
                  <span class="choice-text">
                    <span class="choice-title">{f.title}</span>
                    <span class="choice-meta">{t('welcome.addedList')}</span>
                  </span>
                  <span class="checkbox" aria-hidden="true">
                    <Icon name="check" size={16} stroke={3} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <OpmlFileButton class="btn btn-outline" onDone={finish} />
        </form>

        <section class="stack-s" aria-labelledby="sug-title">
          <h2 id="sug-title" class="label">
            {t('welcome.suggest')}
          </h2>
          <div class="chips" role="tablist">
            {CATS.map((c) => (
              <button key={c} type="button" role="tab" aria-selected={cat === c} class="chip" onClick={() => setCat(c)}>
                {t(`welcome.cat.${c}` as MessageKey)}
              </button>
            ))}
          </div>
          <div class="stack-xs" role="tabpanel">
            {SUGGESTIONS[cat].map((s) => (
              <button key={s.url} type="button" role="checkbox" aria-checked={picked.has(s.url)} class="choice" onClick={() => toggle(s.url)}>
                <FeedAvatar feed={{ title: s.name, url: s.url, iconUrl: s.icon }} size={36} />
                <span class="choice-text">
                  <span class="choice-title">{s.name}</span>
                  <span class="choice-meta">{t(`welcome.kind.${s.kind}` as MessageKey)}</span>
                </span>
                <span class="checkbox" aria-hidden="true">
                  {picked.has(s.url) && <Icon name="check" size={16} stroke={3} />}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      <footer class="welcome-foot">
        <button type="button" class="btn btn-primary btn-block" disabled={!total || !!progress} aria-busy={!!progress} onClick={() => void startReading()}>
          {progress ? t('welcome.adding', progress) : total ? t('welcome.start', { n: total }) : t('welcome.none')}
        </button>
        <button type="button" class="btn btn-link" onClick={() => { void refreshAllFeeds(); void start(); }}>
          {t('welcome.skip')}
        </button>
        <LegalLinks />
      </footer>
    </div>
  );
}
