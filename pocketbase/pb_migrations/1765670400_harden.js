// Harden (Phase 5): IP thật sau Cloudflare cho rate limit, backup tự động hằng ngày.
migrate(
  (app) => {
    const s = app.settings();
    // Cloudflare → Traefik → PocketBase. CF-Connecting-IP do Cloudflare ghi đè (client không giả được qua Cloudflare);
    // X-Forwarded-For (mục cuối, do Traefik thêm) chỉ dùng khi request không qua Cloudflare.
    s.trustedProxy.headers = ['CF-Connecting-IP', 'X-Forwarded-For'];
    s.trustedProxy.useLeftmostIP = false;
    // Backup 03:17 UTC mỗi ngày vào pb_data/backups (cùng volume), giữ 7 bản. Bản ngoài máy chủ: cấu hình S3 sau.
    s.backups.cron = '17 3 * * *';
    s.backups.cronMaxKeep = 7;
    app.save(s);
  },
  (app) => {
    const s = app.settings();
    s.trustedProxy.headers = ['X-Forwarded-For'];
    s.backups.cron = '';
    app.save(s);
  }
);
