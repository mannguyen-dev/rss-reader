// Backup ngoài máy chủ: khi có đủ biến BACKUP_S3_* trong env (Coolify), PocketBase lưu backup hằng ngày
// lên S3/Cloudflare R2 thay vì pb_data/backups. Khoá chỉ nằm trong env, không nằm trong repo.
// R2: BACKUP_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com, BACKUP_S3_REGION=auto (mặc định).
onBootstrap((e) => {
  e.next();
  const endpoint = $os.getenv('BACKUP_S3_ENDPOINT').trim();
  const bucket = $os.getenv('BACKUP_S3_BUCKET').trim();
  const accessKey = $os.getenv('BACKUP_S3_ACCESS_KEY_ID').trim();
  const secret = $os.getenv('BACKUP_S3_SECRET_ACCESS_KEY').trim();
  const region = $os.getenv('BACKUP_S3_REGION').trim() || 'auto';
  const given = [endpoint, bucket, accessKey, secret].filter(Boolean).length;
  // Không có biến nào: giữ nguyên cấu hình (có thể đã đặt tay trong trang admin).
  if (given === 0) return;
  if (given < 4 || !/^https:\/\/[^/\s]+$/.test(endpoint)) {
    // Không in giá trị nào: chỉ báo thiếu/sai để sửa env.
    e.app.logger().error('backup S3: cần đủ BACKUP_S3_ENDPOINT (https://host), _BUCKET, _ACCESS_KEY_ID, _SECRET_ACCESS_KEY');
    return;
  }
  const s = e.app.settings();
  const s3 = s.backups.s3;
  const same =
    s3.enabled &&
    s3.endpoint === endpoint &&
    s3.bucket === bucket &&
    s3.region === region &&
    s3.accessKey === accessKey &&
    s3.secret === secret &&
    s3.forcePathStyle;
  if (same) return;
  s3.enabled = true;
  s3.endpoint = endpoint;
  s3.bucket = bucket;
  s3.region = region;
  s3.accessKey = accessKey;
  s3.secret = secret;
  s3.forcePathStyle = true;
  e.app.save(s);
  e.app.logger().info('backup S3: đã bật', 'bucket', bucket);
});
