// Bật đăng nhập Google khi có GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET trong env (Coolify).
// Redirect URL cần khai trong Google Cloud Console: <PB_APP_URL>/api/oauth2-redirect
onBootstrap((e) => {
  e.next();
  const clientId = $os.getenv('GOOGLE_CLIENT_ID');
  const clientSecret = $os.getenv('GOOGLE_CLIENT_SECRET');
  const users = e.app.findCollectionByNameOrId('users');
  const on = !!(clientId && clientSecret);
  if (!on && !users.oauth2.enabled) return;
  users.oauth2.enabled = on;
  users.oauth2.providers = on ? [{ name: 'google', clientId, clientSecret }] : [];
  e.app.save(users);
});
