// Test API rules của PocketBase với server thật: 2 tài khoản không đọc/sửa được dữ liệu của nhau (IDOR).
// Chạy: PB_BIN=/đường/dẫn/pocketbase node --test pocketbase/test  (không có PB_BIN thì bỏ qua).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BIN = process.env.PB_BIN;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS = join(ROOT, 'pb_migrations');
const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { email: 'admin@test.local', password: 'admin-pass-1234567' };

let server;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tokens = {};
const ids = {};

async function api(path, { token, method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: token } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : undefined };
}

async function signup(email) {
  const password = 'pass-' + email.padEnd(12, 'x');
  const created = await api('/api/collections/users/records', { method: 'POST', body: { email, password, passwordConfirm: password } });
  assert.equal(created.status, 200, JSON.stringify(created.json));
  const auth = await api('/api/collections/users/auth-with-password', { method: 'POST', body: { identity: email, password } });
  assert.equal(auth.status, 200);
  return { token: auth.json.token, id: auth.json.record.id };
}

describe('PocketBase API rules', { skip: !BIN && 'cần PB_BIN' }, () => {
  before(async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rivo-pb-'));
    const args = ['--dir', join(dir, 'pb_data'), '--migrationsDir', MIGRATIONS];
    execFileSync(BIN, ['migrate', 'up', ...args], { stdio: 'ignore' });
    execFileSync(BIN, ['superuser', 'upsert', ADMIN.email, ADMIN.password, ...args], { stdio: 'ignore' });
    server = spawn(BIN, ['serve', `--http=127.0.0.1:${PORT}`, '--hooksDir', join(ROOT, 'pb_hooks'), '--dev=false', ...args], { stdio: 'ignore' });
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch(`${BASE}/api/health`)).ok) break;
      } catch {
        // chưa lên
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    for (const who of ['a', 'b']) {
      const u = await signup(`${who}@test.local`);
      tokens[who] = u.token;
      ids[who] = u.id;
    }
    const admin = await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: ADMIN.email, password: ADMIN.password } });
    tokens.admin = admin.json.token;
  });
  after(() => server?.kill());

  it('khách không đăng nhập không đọc/ghi được', async () => {
    for (const c of ['folders', 'feeds', 'item_states', 'watermarks', 'settings', 'devices']) {
      const list = await api(`/api/collections/${c}/records`);
      assert.equal(list.json.totalItems ?? 0, 0, c);
    }
    const create = await api('/api/collections/folders/records', { method: 'POST', body: { owner: ids.a, clientId: 'x', name: 'Hack' } });
    assert.equal(create.status, 400);
  });

  it('chỉ tạo được bản ghi của chính mình', async () => {
    const ok = await api('/api/collections/feeds/records', {
      token: tokens.a, method: 'POST',
      body: { owner: ids.a, clientId: 'feed-1', url: 'https://example.com/rss', title: 'A', clientUpdatedAt: 1 }
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    ids.feedA = ok.json.id;
    const forged = await api('/api/collections/feeds/records', {
      token: tokens.b, method: 'POST', body: { owner: ids.a, clientId: 'feed-x', url: 'https://example.com/x' }
    });
    assert.equal(forged.status, 400);
    const noOwner = await api('/api/collections/feeds/records', { token: tokens.b, method: 'POST', body: { clientId: 'feed-y', url: 'https://example.com/y' } });
    assert.equal(noOwner.status, 400);
  });

  it('không xem, sửa, xoá, liệt kê được bản ghi của người khác', async () => {
    const path = `/api/collections/feeds/records/${ids.feedA}`;
    assert.equal((await api(path, { token: tokens.b })).status, 404);
    assert.equal((await api(path, { token: tokens.b, method: 'PATCH', body: { title: 'đổi' } })).status, 404);
    assert.equal((await api(path, { token: tokens.b, method: 'DELETE' })).status, 404);
    const listB = await api('/api/collections/feeds/records', { token: tokens.b });
    assert.equal(listB.json.totalItems, 0);
    const filtered = await api(`/api/collections/feeds/records?filter=${encodeURIComponent(`owner = "${ids.a}"`)}`, { token: tokens.b });
    assert.equal(filtered.json.totalItems, 0);
    const listA = await api('/api/collections/feeds/records', { token: tokens.a });
    assert.equal(listA.json.totalItems, 1);
    // Bản ghi vẫn nguyên.
    assert.equal((await api(path, { token: tokens.a })).json.title, 'A');
  });

  it('không chuyển bản ghi sang người khác', async () => {
    const r = await api(`/api/collections/feeds/records/${ids.feedA}`, { token: tokens.a, method: 'PATCH', body: { owner: ids.b } });
    assert.equal(r.status, 404);
    const same = await api(`/api/collections/feeds/records/${ids.feedA}`, { token: tokens.a, method: 'PATCH', body: { owner: ids.a, title: 'A2' } });
    assert.equal(same.status, 200);
  });

  it('batch cũng theo đúng quyền', async () => {
    const r = await api('/api/batch', {
      token: tokens.b, method: 'POST',
      body: { requests: [
        { method: 'POST', url: '/api/collections/item_states/records', body: { owner: ids.b, articleId: 'ab12', read: true } },
        { method: 'POST', url: '/api/collections/item_states/records', body: { owner: ids.a, articleId: 'cd34', read: true } }
      ] }
    });
    assert.equal(r.status, 400);
    // Cả lô bị huỷ (một transaction): bản ghi hợp lệ trong lô cũng không được lưu.
    assert.equal((await api('/api/collections/item_states/records', { token: tokens.b })).json.totalItems, 0);
    const ok = await api('/api/batch', {
      token: tokens.b, method: 'POST',
      body: { requests: [{ method: 'POST', url: '/api/collections/item_states/records', body: { owner: ids.b, articleId: 'ab12', read: true } }] }
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
  });

  it('khoá duy nhất theo chủ sở hữu, dữ liệu sai bị từ chối', async () => {
    const dup = await api('/api/collections/item_states/records', { token: tokens.b, method: 'POST', body: { owner: ids.b, articleId: 'ab12' } });
    assert.equal(dup.status, 400);
    // Người khác dùng cùng articleId thì được.
    const other = await api('/api/collections/item_states/records', { token: tokens.a, method: 'POST', body: { owner: ids.a, articleId: 'ab12' } });
    assert.equal(other.status, 200);
    const bad = [
      ['feeds', { url: 'javascript:alert(1)', clientId: 'f2' }],
      ['feeds', { url: 'https://example.com', clientId: '../x' }],
      ['item_states', { articleId: 'NOT HEX' }],
      ['settings', { key: 'a b', value: 1 }],
      ['settings', { key: 'big', value: 'x'.repeat(30000) }],
      // Tóm tắt bài đã lưu có giới hạn kích thước: không dùng làm chỗ chứa toàn văn.
      ['item_states', { articleId: 'ef56', saved: true, article: { title: 'T', summary: 'x'.repeat(9000) } }]
    ];
    for (const [c, body] of bad) {
      const r = await api(`/api/collections/${c}/records`, { token: tokens.a, method: 'POST', body: { owner: ids.a, ...body } });
      assert.equal(r.status, 400, `${c} ${JSON.stringify(body).slice(0, 60)}`);
    }
  });

  it('trạng thái bài lưu kèm tóm tắt bài (ADR-021), sửa trường khác không mất tóm tắt', async () => {
    const article = { feedId: 'f1', title: 'Bài', summary: 'Tóm tắt', publishedAt: 5, url: 'https://example.com/p' };
    const made = await api('/api/collections/item_states/records', { token: tokens.a, method: 'POST', body: { owner: ids.a, articleId: 'aa99', saved: true, article } });
    assert.equal(made.status, 200);
    const upd = await api(`/api/collections/item_states/records/${made.json.id}`, { token: tokens.a, method: 'PATCH', body: { read: true } });
    assert.equal(upd.status, 200);
    assert.deepEqual(upd.json.article, article);
  });

  it('người dùng chỉ thấy chính mình', async () => {
    assert.equal((await api(`/api/collections/users/records/${ids.a}`, { token: tokens.b })).status, 404);
    const list = await api('/api/collections/users/records', { token: tokens.b });
    assert.deepEqual(list.json.items.map((u) => u.id), [ids.b]);
    assert.equal((await api(`/api/collections/users/records/${ids.a}`, { token: tokens.b, method: 'PATCH', body: { name: 'x' } })).status, 404);
  });

  it('xoá tài khoản thì xoá luôn dữ liệu đồng bộ', async () => {
    await sleep(3200); // qua cửa sổ rate limit đăng nhập (2 lần / 3 giây)
    const u = await signup('c@test.local');
    const f = await api('/api/collections/folders/records', { token: u.token, method: 'POST', body: { owner: u.id, clientId: 'd1', name: 'X' } });
    assert.equal(f.status, 200);
    assert.equal((await api(`/api/collections/users/records/${u.id}`, { token: u.token, method: 'DELETE' })).status, 204);
    assert.equal((await api(`/api/collections/folders/records/${f.json.id}`, { token: tokens.admin })).status, 404);
  });

  it('cài đặt server: bật rate limit, batch, không ghi IP', async () => {
    const s = await api('/api/settings', { token: tokens.admin });
    assert.equal(s.status, 200);
    assert.equal(s.json.rateLimits.enabled, true);
    assert.equal(s.json.batch.enabled, true);
    assert.equal(s.json.meta.appName, 'Rivo');
    assert.deepEqual(s.json.trustedProxy.headers, ['CF-Connecting-IP', 'X-Forwarded-For']);
    assert.equal(s.json.trustedProxy.useLeftmostIP, false);
    assert.equal(s.json.backups.cron, '17 3 * * *');
    assert.equal(s.json.backups.cronMaxKeep, 7);
    assert.equal(s.json.logs.logIP, false);
    // Người dùng thường không đọc được cài đặt.
    assert.equal((await api('/api/settings', { token: tokens.a })).status, 403);
  });

  it('giới hạn số lần đăng nhập (chống dò mật khẩu)', async () => {
    await sleep(3200);
    const codes = [];
    for (let i = 0; i < 4; i++) {
      const r = await api('/api/collections/users/auth-with-password', { method: 'POST', body: { identity: 'a@test.local', password: 'sai-mat-khau' } });
      codes.push(r.status);
    }
    assert.ok(codes.includes(429), codes.join(','));
  });

  it('rate limit tính theo IP thật sau Cloudflare (CF-Connecting-IP), không gộp mọi người chung một IP', async () => {
    await sleep(3200);
    const login = (ip) => api('/api/collections/users/auth-with-password', {
      method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: { identity: 'a@test.local', password: 'sai-mat-khau' }
    });
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await login('203.0.113.1')).status);
    assert.ok(codes.includes(429), codes.join(','));
    assert.equal((await login('203.0.113.2')).status, 400);
  });

  it('đồng bộ lần đầu: nhiều lô 50 bản ghi liên tiếp không bị rate limit (create + update)', async () => {
    const u = await signup('bulk@test.local');
    const lot = (from, read) => ({
      requests: Array.from({ length: 50 }, (_, i) => {
        const id = (from + i).toString(16).padStart(15, '0');
        return { method: 'PUT', url: '/api/collections/item_states/records', body: { id, owner: u.id, articleId: 'ab' + id, read, clientUpdatedAt: 1 } };
      })
    });
    // 3 lô tạo mới (150 "create") rồi 3 lô ghi đè (150 "update"), cách nhau đủ để qua giới hạn /api/batch 3 lô/giây.
    for (const [from, read] of [[0, true], [50, true], [100, true], [0, false], [50, false], [100, false]]) {
      const r = await api('/api/batch', { token: u.token, method: 'POST', body: lot(from, read) });
      assert.equal(r.status, 200, JSON.stringify(r.json).slice(0, 300));
      await sleep(350);
    }
    // Khách vẫn theo giới hạn mặc định.
    const s = await api('/api/settings', { token: tokens.admin });
    assert.ok(s.json.rateLimits.rules.some((r) => r.label === '*:create' && r.maxRequests === 20));
    assert.ok(s.json.rateLimits.rules.some((r) => r.label === 'item_states:create' && r.audience === '@auth'));
  });

  it('nguồn: tuỳ chọn toàn bài chỉ nhận rỗng / open / prefetch; cờ muted', async () => {
    const u = await signup('fulltext@test.local');
    const make = (clientId, fullText) => api('/api/collections/feeds/records', {
      token: u.token, method: 'POST', body: { owner: u.id, clientId, url: 'https://tuoitre.vn/rss/home.rss', title: 'TT', fullText }
    });
    const ok = await make('f-ok', 'prefetch');
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.fullText, 'prefetch');
    assert.equal((await make('f-bad', '<script>')).status, 400);
    // Cờ ẩn khỏi dòng chung (muted): lưu được, mặc định false. Dùng chung tài khoản: đăng ký bị giới hạn tần suất.
    const muted = await api('/api/collections/feeds/records', {
      token: u.token, method: 'POST', body: { owner: u.id, clientId: 'm-on', url: 'https://tuoitre.vn/rss/home.rss', title: 'TT', muted: true }
    });
    assert.equal(muted.status, 200, JSON.stringify(muted.json));
    assert.equal(muted.json.muted, true);
    assert.equal(ok.json.muted, false);
  });

  it('header bảo mật: HSTS, nosniff', async () => {
    const res = await fetch(BASE + '/api/health');
    assert.equal(res.headers.get('strict-transport-security'), 'max-age=31536000');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });
});
