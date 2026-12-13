import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t } from '../../core/i18n';
import { Icon, type IconName } from '../../core/ui/Icon';
import { Sheet } from '../../core/ui/Sheet';
import { feeds, folders, stats } from '../feeds/store';
import { FeedAvatar } from '../feeds/parts';
import { resolveStream, streamUnread, type StreamDef } from './streams';
import { syncShort } from '../account/status';

const SMART: readonly { stream: string; icon: IconName }[] = [
  { stream: '', icon: 'list' },
  { stream: 'unread', icon: 'unread' },
  { stream: 'media', icon: 'media' },
  { stream: 'social', icon: 'social' }
];

function Row({ def, icon, avatar, selected, onSelect }: { def: StreamDef; icon?: IconName; avatar?: preact.ComponentChildren; selected: boolean; onSelect: () => void }) {
  const n = streamUnread(def, stats.value);
  return (
    <button type="button" role="radio" aria-checked={selected} class="picker-row" onClick={onSelect}>
      <span class="radio" aria-hidden="true" />
      {avatar ?? (icon && <Icon name={icon} size={18} />)}
      <span class="picker-name">{def.titleKey ? t(def.titleKey) : def.title}</span>
      {n > 0 && <span class="count">{n}</span>}
    </button>
  );
}

/** Bảng chọn dòng tin (mobile/tablet): dòng thông minh, thư mục, nguồn lẻ. */
export function StreamPicker({ current, onClose }: { current: StreamDef; onClose: () => void }) {
  const { route } = useLocation();
  const [chosen, setChosen] = useState<StreamDef>(current);
  const smart = SMART.map((s) => ({ ...s, def: resolveStream(s.stream, undefined, feeds.value, folders.value)! }));
  const folderDefs = folders.value.map((f) => resolveStream('folder', f.id, feeds.value, folders.value)!);
  const loose = feeds.value.filter((f) => !f.folderId);
  const pick = (def: StreamDef) => setChosen(def);
  const go = () => {
    onClose();
    route(chosen.href);
  };
  const chosenTitle = chosen.titleKey ? t(chosen.titleKey) : (chosen.title ?? '');
  return (
    <Sheet title={t('picker.title')} onClose={onClose}>
      <p class="sheet-text">{syncShort.value}</p>
      <div role="radiogroup" aria-label={t('picker.title')} class="picker-list">
        {smart.map((s) => (
          <Row key={s.def.id} def={s.def} icon={s.icon} selected={chosen.id === s.def.id} onSelect={() => pick(s.def)} />
        ))}
        {folderDefs.length > 0 && (
          <div class="picker-section">
            <span>{t('picker.folders')}</span>
            <a href="/feeds" onClick={onClose}>
              {t('nav.manage')}
            </a>
          </div>
        )}
        {folderDefs.map((d) => (
          <Row key={d.id} def={d} icon="folder" selected={chosen.id === d.id} onSelect={() => pick(d)} />
        ))}
        {loose.length > 0 && (
          <div class="picker-section">
            <span>{t('picker.feeds')}</span>
          </div>
        )}
        {loose.map((f) => {
          const d = resolveStream('feed', f.id, feeds.value, folders.value)!;
          return <Row key={d.id} def={d} avatar={<FeedAvatar feed={f} size={20} />} selected={chosen.id === d.id} onSelect={() => pick(d)} />;
        })}
      </div>
      <div class="sheet-actions">
        <a class="btn btn-outline" href="/feeds/add" onClick={onClose}>
          <Icon name="plus" size={18} />
          {t('nav.addFeed')}
        </a>
        <button type="button" class="btn btn-primary" onClick={go}>
          {t('picker.go', { title: chosenTitle })}
        </button>
      </div>
    </Sheet>
  );
}
