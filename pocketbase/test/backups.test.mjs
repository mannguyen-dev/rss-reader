// Test hook backups.pb.js: biến BACKUP_S3_* bật backup lên S3 (R2) và backup thật sự đi lên bucket.
// Dùng một S3 giả tối giản (PUT/GET/HEAD/DELETE + ListObjectsV2) để không cần khoá thật.
// Chạy: PB_BIN=/đường/dẫn/pocketbase node --test pocketbase/test  (không có PB_BIN thì bỏ qua).
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BIN = process.env.PB_BIN;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ADMIN = { email: 'admin@test.local', password: 'admin-pass-1234567' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const running = [];

function fakeS3() {
  const objects = new Map();
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const key = decodeURIComponent(url.pathname.split('/').slice(2).join('/'));
    const chunks = [];
    for await (const c of req) chunks.push(c);
    if (req.method === 'PUT') {
      objects.set(key, Buffer.concat(chunks));
      res.setHeader('ETag', '"1"');
      return res.end();
    }
    if (req.method === 'GET' && url.searchParams.get('list-type') === '2') {
      const prefix = url.searchParams.get('prefix') ?? '';
      const items = [...objects]
        .filter(([k]) => k.startsWith(prefix))
        .map(([k, v]) => `<Contents><Key>${k}</Key><Size>${v.length}</Size><LastModified>2026-12-13T00:00:00.000Z</LastModified><ETag>"1"</ETag></Contents>`);
      res.setHeader('Content-Type', 'application/xml');
      return res.end(`<?xml version="1.0"?><ListBucketResult><Name>b</Name><Prefix>${prefix}</Prefix><KeyCount>${items.length}</KeyCount><IsTruncated>false</IsTruncated>${items.join('')}</ListBucketResult>`);
    }
    const obj = objects.get(key);
    if (req.method === 'DELETE') {
      objects.delete(key);
      res.statusCode = 204;
      return res.end();
    }
    if (!obj) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/xml');
      return res.end('<Error><Code>NoSuchKey</Code></Error>');
    }
    res.setHeader('Content-Length', obj.length);
    res.setHeader('Last-Modified', new Date(0).toUTCString());
    res.setHeader('ETag', '"1"');
    return res.end(req.method === 'HEAD' ? undefined : obj);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, objects, port: server.address().port })));
}

async function startPb(env) {
  const port = 19000 + Math.floor(Math.random() * 1000);
  const dir = mkdtempSync(join(tmpdir(), 'rivo-pb-bk-'));
  const args = ['--dir', join(dir, 'pb_data'), '--migrationsDir', join(ROOT, 'pb_migrations')];
  execFileSync(BIN, ['migrate', 'up', ...args], { stdio: 'ignore' });
  execFileSync(BIN, ['superuser', 'upsert', ADMIN.email, ADMIN.password, ...args], { stdio: 'ignore' });
  const proc = spawn(BIN, ['serve', `--http=127.0.0.1:${port}`, '--hooksDir', join(ROOT, 'pb_hooks'), '--dev=false', ...args], {
    stdio: 'ignore',
    env: { ...process.env, ...env }
  });
  running.push(proc);
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) break;
    } catch {
      // chưa lên
    }
    await sleep(100);
  }
  const auth = await (
    await fetch(`${base}/api/collections/_superusers/auth-with-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identity: ADMIN.email, password: ADMIN.password })
    })
  ).json();
  const call = async (path, method = 'GET', body) => {
    const res = await fetch(base + path, {
      method,
      headers: { authorization: auth.token, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : undefined };
  };
  return call;
}

describe('backup S3 qua env', { skip: !BIN && 'cần PB_BIN' }, () => {
  after(() => running.forEach((p) => p.kill()));

  it('đủ biến → bật S3, region mặc định auto, backup được lưu lên bucket', async () => {
    const call = await startPb({
      BACKUP_S3_ENDPOINT: 'https://acc123.r2.cloudflarestorage.com',
      BACKUP_S3_BUCKET: 'rivo-backups',
      BACKUP_S3_ACCESS_KEY_ID: 'test-key',
      BACKUP_S3_SECRET_ACCESS_KEY: 'test-secret'
    });
    const settings = await call('/api/settings');
    const cfg = settings.json.backups;
    assert.equal(cfg.s3.enabled, true);
    assert.equal(cfg.s3.bucket, 'rivo-backups');
    assert.equal(cfg.s3.region, 'auto');
    assert.equal(cfg.s3.forcePathStyle, true);
    assert.equal(cfg.cron, '17 3 * * *', 'giữ lịch backup hằng ngày');
    assert.ok(!JSON.stringify(settings.json).includes('test-secret'), 'API không trả secret');
  });

  it('backup thật đi lên S3 (endpoint http cục bộ, đặt qua API sau khi hook bật)', async () => {
    const s3 = await fakeS3();
    after(() => s3.server.close());
    const call = await startPb({
      BACKUP_S3_ENDPOINT: 'https://placeholder.r2.cloudflarestorage.com',
      BACKUP_S3_BUCKET: 'b',
      BACKUP_S3_ACCESS_KEY_ID: 'k',
      BACKUP_S3_SECRET_ACCESS_KEY: 's'
    });
    // Hook chỉ nhận https; để thử luồng upload với S3 giả (http) thì trỏ endpoint qua API admin.
    const patched = await call('/api/settings', 'PATCH', {
      backups: { s3: { enabled: true, endpoint: `http://127.0.0.1:${s3.port}`, bucket: 'b', region: 'auto', accessKey: 'k', secret: 's', forcePathStyle: true } }
    });
    assert.equal(patched.status, 200, JSON.stringify(patched.json));
    const made = await call('/api/backups', 'POST', { name: 'test_backup.zip' });
    assert.equal(made.status, 204, JSON.stringify(made.json));
    assert.ok([...s3.objects.keys()].some((k) => k.endsWith('test_backup.zip')), 'file zip nằm trên S3');
    const list = await call('/api/backups');
    assert.ok(list.json.some((b) => b.key === 'test_backup.zip'));
  });

  it('thiếu biến hoặc endpoint không phải https → không bật S3', async () => {
    const call = await startPb({ BACKUP_S3_ENDPOINT: 'http://evil.local', BACKUP_S3_BUCKET: 'b', BACKUP_S3_ACCESS_KEY_ID: 'k', BACKUP_S3_SECRET_ACCESS_KEY: 's' });
    assert.equal((await call('/api/settings')).json.backups.s3.enabled, false);
    const call2 = await startPb({ BACKUP_S3_BUCKET: 'b' });
    assert.equal((await call2('/api/settings')).json.backups.s3.enabled, false);
  });
});
