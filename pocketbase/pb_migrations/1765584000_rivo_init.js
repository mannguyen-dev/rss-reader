// Lược đồ đồng bộ của Rivo (docs/ARCHITECTURE.md, ADR-005, ADR-006).
// Mọi collection thuộc về một người dùng: chỉ chính chủ đọc/ghi được (chặn IDOR).
// Không lưu nội dung bài, chỉ cấu hình và trạng thái.

/** Quy tắc chung: phải đăng nhập, chỉ thấy bản ghi của mình, không tạo hộ / chuyển bản ghi sang người khác. */
const OWNER = 'owner = @request.auth.id';
const RULES = {
  listRule: `@request.auth.id != "" && ${OWNER}`,
  viewRule: `@request.auth.id != "" && ${OWNER}`,
  createRule: '@request.auth.id != "" && @request.body.owner = @request.auth.id',
  updateRule: `@request.auth.id != "" && ${OWNER} && @request.body.owner:changed = false`,
  deleteRule: `@request.auth.id != "" && ${OWNER}`
};

const CLIENT_ID = '^[A-Za-z0-9_-]+$';

const text = (name, max, extra = {}) => ({ type: 'text', name, max, ...extra });
const num = (name, extra = {}) => ({ type: 'number', name, ...extra });
const bool = (name) => ({ type: 'bool', name });

function owned(name, fields, uniqueOn) {
  return new Collection({
    type: 'base',
    name,
    ...RULES,
    fields: [
      { type: 'relation', name: 'owner', required: true, maxSelect: 1, collectionId: '_pb_users_auth_', cascadeDelete: true },
      ...fields,
      // Thời điểm sửa trên máy: xung đột thì bản mới hơn thắng (last-write-wins).
      num('clientUpdatedAt', { min: 0, onlyInt: true }),
      { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
      { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true }
    ],
    indexes: [
      `CREATE UNIQUE INDEX idx_${name}_owner_key ON ${name} (owner, ${uniqueOn})`,
      // Kéo thay đổi theo con trỏ "updated".
      `CREATE INDEX idx_${name}_owner_updated ON ${name} (owner, updated)`
    ]
  });
}

migrate(
  (app) => {
    app.save(owned('folders', [
      text('clientId', 64, { required: true, pattern: CLIENT_ID }),
      text('name', 100),
      num('order', { onlyInt: true }),
      bool('deleted')
    ], 'clientId'));

    app.save(owned('feeds', [
      text('clientId', 64, { required: true, pattern: CLIENT_ID }),
      text('url', 2048, { required: true, pattern: '^https?://[^\\s]+$' }),
      text('title', 300),
      text('folderClientId', 64, { pattern: CLIENT_ID }),
      bool('deleted')
    ], 'clientId'));

    app.save(owned('item_states', [
      text('articleId', 64, { required: true, pattern: '^[a-f0-9]+$' }),
      bool('read'),
      bool('saved'),
      num('savedAt', { min: 0, onlyInt: true }),
      bool('hidden'),
      num('position', { min: 0 })
    ], 'articleId'));

    app.save(owned('watermarks', [
      text('feedClientId', 64, { required: true, pattern: CLIENT_ID }),
      num('readBefore', { min: 0, onlyInt: true }),
      bool('deleted')
    ], 'feedClientId'));

    app.save(owned('settings', [
      text('key', 64, { required: true, pattern: '^[A-Za-z0-9._-]+$' }),
      { type: 'json', name: 'value', maxSize: 20000 }
    ], 'key'));

    app.save(owned('devices', [
      text('clientId', 64, { required: true, pattern: CLIENT_ID }),
      text('name', 100),
      text('platform', 50),
      num('lastSeen', { min: 0, onlyInt: true })
    ], 'clientId'));

    // Người dùng: đăng ký mở, chỉ thấy chính mình. Chưa có dịch vụ gửi mail nên tắt mail cảnh báo đăng nhập.
    const users = app.findCollectionByNameOrId('users');
    users.authAlert.enabled = false;
    app.save(users);

    const s = app.settings();
    s.meta.appName = 'Rivo';
    const appUrl = $os.getenv('PB_APP_URL');
    if (appUrl) s.meta.appURL = appUrl;
    // Coolify (Traefik) đứng trước: lấy IP thật từ X-Forwarded-For, phần tử phải nhất do Traefik thêm.
    s.trustedProxy.headers = ['X-Forwarded-For'];
    s.trustedProxy.useLeftmostIP = false;
    s.rateLimits.enabled = true;
    // Đồng bộ đẩy theo lô.
    s.batch.enabled = true;
    s.batch.maxRequests = 50;
    s.logs.logIP = false;
    app.save(s);

    // Superuser đầu tiên từ env của Coolify (không ghi vào repo).
    const email = $os.getenv('PB_ADMIN_EMAIL');
    const password = $os.getenv('PB_ADMIN_PASSWORD');
    if (email && password) {
      const record = new Record(app.findCollectionByNameOrId('_superusers'));
      record.set('email', email);
      record.set('password', password);
      app.save(record);
    }
  },
  (app) => {
    for (const name of ['devices', 'settings', 'watermarks', 'item_states', 'feeds', 'folders']) {
      try {
        app.delete(app.findCollectionByNameOrId(name));
      } catch {
        // đã xoá
      }
    }
  }
);
