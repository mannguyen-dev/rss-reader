import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('Cài đặt đọc bài và lưu trữ: được nhớ sau khi tải lại', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('radiogroup', { name: 'Chủ đề khi đọc' }).getByRole('radio', { name: 'Sepia' }).click();
  await page.getByLabel('Cỡ chữ khi đọc').fill('20');
  await page.getByLabel('Font chữ').selectOption('sans');
  await page.getByRole('switch', { name: /Tự làm mới khi mở app/ }).click();
  await page.getByLabel('Giữ bài đã đọc').selectOption('7');
  await page.reload();
  await expect(page.getByRole('radiogroup', { name: 'Chủ đề khi đọc' }).getByRole('radio', { name: 'Sepia' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('20 px')).toBeVisible();
  await expect(page.getByLabel('Font chữ')).toHaveValue('sans');
  await expect(page.getByRole('switch', { name: /Tự làm mới khi mở app/ })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByLabel('Giữ bài đã đọc')).toHaveValue('7');

  await page.getByRole('button', { name: 'Dọn bài cũ ngay' }).click();
  await expect(page.getByRole('status')).toContainText('Đã dọn 0 bài cũ');
});
