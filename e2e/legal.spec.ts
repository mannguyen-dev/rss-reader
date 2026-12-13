import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('quyền riêng tư & điều khoản: mở từ màn chào mừng, đăng ký, cài đặt; chuyển qua lại; tiếng Anh', async ({ page }) => {
  await page.goto('/welcome');
  await page.getByRole('link', { name: 'Quyền riêng tư' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chính sách quyền riêng tư');
  await expect(page.getByRole('heading', { name: /Máy chủ tải tin/ })).toBeVisible();
  await expect(page.getByText('Nội dung bài viết không được gửi lên máy chủ.', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Liên hệ' })).toBeVisible();

  await page.getByRole('link', { name: 'Điều khoản sử dụng' }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Điều khoản sử dụng');
  await expect(page.getByText('pháp luật Việt Nam')).toBeVisible();

  // Màn đăng ký (khi có PocketBase): dòng đồng ý điều khoản.
  await page.goto('/login');
  const registerTab = page.getByRole('tab', { name: 'Đăng ký' });
  if (await registerTab.count()) {
    await registerTab.click();
    await expect(page.locator('.legal-consent')).toContainText('Khi tạo tài khoản, bạn đồng ý với Điều khoản và Quyền riêng tư');
  }

  await page.goto('/settings');
  await expect(page.getByRole('link', { name: 'Điều khoản' })).toHaveAttribute('href', '/terms');
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy');
});
