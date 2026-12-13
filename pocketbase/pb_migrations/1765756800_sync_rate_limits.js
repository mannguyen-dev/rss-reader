// Rate limit mặc định "*:create" (20 lần / 5 giây / IP) tính cả từng bản ghi trong một lô /api/batch:
// lô 50 bản ghi đầu tiên đã bị 429 ở bản ghi thứ 21, đồng bộ lần đầu không bao giờ xong.
// Upsert bản ghi đã có là "update": không có rule riêng thì rơi vào "/api/" (300 / 10 giây), cũng tính từng bản ghi.
// Nới riêng cho người đã đăng nhập ghi vào các collection đồng bộ; khách vẫn theo "*:create".
const SYNC = ['folders', 'feeds', 'item_states', 'watermarks', 'settings', 'devices'];
const ACTIONS = ['create', 'update'];
const LABELS = SYNC.flatMap((c) => ACTIONS.map((a) => `${c}:${a}`));
// Đọc/ghi danh sách rule qua JSON (unmarshal) để đúng kiểu Go; giữ nguyên các rule khác.
const others = (s) => JSON.parse(JSON.stringify(s.rateLimits.rules)).filter((r) => !LABELS.includes(r.label));
const setRules = (s, rules) => unmarshal({ rateLimits: { enabled: s.rateLimits.enabled, rules } }, s);

migrate(
  (app) => {
    const s = app.settings();
    const rules = others(s);
    // /api/batch cho 3 lô / giây; 600 bản ghi / 10 giây ≈ 12 lô 50 bản ghi, đủ cho lần gộp đầu, vẫn chặn spam.
    for (const label of LABELS) rules.push({ label, audience: '@auth', maxRequests: 600, duration: 10 });
    setRules(s, rules);
    app.save(s);
  },
  (app) => {
    const s = app.settings();
    setRules(s, others(s));
    app.save(s);
  }
);
