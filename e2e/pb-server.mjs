// PocketBase thật cho e2e đồng bộ (chỉ khi có PB_BIN). Dữ liệu ở thư mục tạm, mỗi lần chạy là một server mới.
// Tắt giới hạn tần suất: e2e đăng nhập nhiều lần từ cùng một IP.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const bin = process.env.PB_BIN;
const port = process.env.E2E_PB_PORT || '8099';
const root = resolve(import.meta.dirname, '..');
const dir = join(mkdtempSync(join(tmpdir(), 'rivo-pb-e2e-')), 'data');
const common = ['--dir', dir, '--migrationsDir', join(root, 'pocketbase/pb_migrations')];
const admin = { identity: 'admin@test.local', password: 'e2e-admin-password-123' };

spawnSync(bin, ['migrate', 'up', ...common], { stdio: 'inherit' });
spawnSync(bin, ['superuser', 'upsert', admin.identity, admin.password, ...common], { stdio: 'inherit' });
const pb = spawn(bin, ['serve', '--http', `127.0.0.1:${port}`, ...common, '--hooksDir', join(root, 'pocketbase/pb_hooks'), '--dev=false', '--origins', 'http://localhost:4173'], { stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { pb.kill(); process.exit(0); });

const base = `http://127.0.0.1:${port}`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(`${base}/api/health`)).ok) break;
  } catch {
    // chưa lên
  }
  await new Promise((r) => setTimeout(r, 100));
}
const auth = await (await fetch(`${base}/api/collections/_superusers/auth-with-password`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(admin)
})).json();
await fetch(`${base}/api/settings`, {
  method: 'PATCH', headers: { 'content-type': 'application/json', authorization: auth.token }, body: JSON.stringify({ rateLimits: { enabled: false } })
});
// Báo sẵn sàng cho Playwright (nó chờ URL dưới đây).
console.log(`pocketbase e2e ready on ${base}`);
