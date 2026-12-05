import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import jsQR from 'jsqr';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/visits', (route) => route.fulfill({ json: { count: 1234 } }));
  await page.route('**/api/share', (route) => route.fulfill({ status: 503, json: { error: 'Offline test fallback' } }));
  await page.goto('/');
  await expect(page.locator('.theme-dot')).toHaveCount(4);
  await expect(page.locator('#webgl-error')).toBeHidden();
  await expect(page.locator('.christmas-countdown')).toBeVisible();
});

test('shared visit total appears on desktop and mobile without counting UI clicks', async ({ page }) => {
  await expect(page.locator('#visit-count')).toHaveText('1,234');
  await expect(page.locator('.site-visits')).toBeVisible();
  let registrations = 0;
  await page.route('**/api/visits', (route) => {
    expect(route.request().method()).toBe('POST');
    registrations++;
    return route.fulfill({ json: { count: 1235 } });
  });
  await page.reload();
  await expect(page.locator('#visit-count')).toHaveText('1,235');
  await page.locator('#btn-appearance').click();
  await page.locator('#btn-appearance-close').click();
  expect(registrations).toBe(1);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(page.locator('.site-visits')).toBeVisible();
  await expect(page.locator('.wordmark')).toBeVisible();
  const visits = await page.locator('.site-visits').boundingBox();
  const share = await page.locator('#btn-mobile-share').boundingBox();
  expect(visits.x + visits.width).toBeLessThanOrEqual(share.x);
  await page.route('**/api/visits', (route) => route.fulfill({ status: 503, json: { error: 'Unavailable' } }));
  await page.reload();
  await expect(page.locator('#visit-count')).toHaveText('—');
  await expect(page.locator('#webgl-error')).toBeHidden();
});

test('presets, custom colors and ambience persist after refresh', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.locator('#btn-appearance').click();
  await page.getByRole('button', { name: '切换玫瑰香槟主题' }).click();
  await expect(page.locator('#theme-caption')).toContainText('玫瑰香槟');
  await page.locator('#color-tree').fill('#ff3344');
  await page.locator('#color-star').fill('#bbddff');
  await page.locator('#tab-ambience').click();
  await page.locator('#range-speed').fill('1.5');
  await page.locator('#range-glow').fill('1.2');
  await page.getByRole('switch', { name: '飘雪' }).click();
  await page.reload();
  await page.locator('#btn-appearance').click();
  await page.locator('#tab-ambience').click();
  await expect(page.locator('#color-tree')).toHaveValue('#ff3344');
  await expect(page.locator('#color-star')).toHaveValue('#bbddff');
  await expect(page.locator('#speed-value')).toHaveText('雀跃');
  await expect(page.locator('#glow-value')).toHaveText('璀璨');
  await expect(page.getByRole('switch', { name: '飘雪' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#theme-caption')).toContainText('我的冬日配色');
  await page.locator('#tab-palette').click();
  await page.getByRole('button', { name: '切换雪夜极光主题' }).click();
  await expect(page.locator('#color-tree')).toHaveValue('#7ccedb');
  await page.reload();
  await expect(page.locator('#theme-caption')).toContainText('雪夜极光');
  expect(errors).toEqual([]);
});

test('tree modes, keyboard controls, immersive view and blessing editor work', async ({ page }) => {
  await page.locator('#view-scatter').click();
  await expect(page.locator('#view-scatter')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('t');
  await expect(page.locator('#view-tree')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#btn-blessing').click();
  await page.locator('#input-blessing-to').fill('TO: 小鹿');
  await page.locator('#input-blessing-body').fill('愿你平安喜乐。\n一起看下一场雪。');
  await page.locator('#btn-blessing-save').click();
  await expect(page.locator('#letter-to')).toHaveText('TO: 小鹿');
  await expect(page.locator('#letter-message')).toContainText('一起看下一场雪。');
  await page.locator('#greeting').click();
  await page.locator('#greeting').fill('送给最好的你');
  await page.keyboard.press('Enter');
  await page.reload();
  await expect(page.locator('#greeting')).toHaveText('送给最好的你');
  await expect(page.locator('#letter-to')).toHaveText('TO: 小鹿');
  await page.locator('#btn-toolbar-hide').click();
  await expect(page.locator('body')).toHaveClass(/toolbar-hidden/);
  await page.locator('#btn-toolbar-show').click();
  await expect(page.locator('body')).not.toHaveClass(/toolbar-hidden/);
});

test('share URL restores the greeting and palette in a fresh browser context', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#btn-appearance').click();
  await page.locator('#color-tree').fill('#ff8877');
  await page.locator('#tab-ambience').click();
  await page.locator('#range-speed').fill('1.4');
  await page.getByRole('switch', { name: '飘雪' }).click();
  await page.locator('#btn-blessing').click();
  await page.locator('#input-blessing-to').fill('TO: 分享测试');
  await page.locator('#input-blessing-body').fill('愿每一份心意，都有回响。');
  await page.locator('#btn-blessing-save').click();
  await page.locator('#btn-share-card').click();
  await page.locator('#share-copy-link').click();
  await expect(page.locator('#share-studio-status')).toContainText('链接已复制');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(url).searchParams.get('v')).toBe('1');
  const fresh = await browser.newContext();
  const recipient = await fresh.newPage();
  await recipient.goto(url);
  await expect(recipient.locator('#color-tree')).toHaveValue('#ff8877');
  await expect(recipient.locator('#letter-to')).toHaveText('TO: 分享测试');
  await expect(recipient.locator('#letter-message')).toContainText('都有回响');
  await expect(recipient.locator('#range-speed')).toHaveValue('1.4');
  await recipient.locator('#btn-appearance').click();
  await recipient.locator('#tab-ambience').click();
  await expect(recipient.getByRole('switch', { name: '飘雪' })).toHaveAttribute('aria-checked', 'false');
  await fresh.close();
});

test('QR and greeting card images contain a decodable personalized share link', async ({ page }) => {
  await page.route('**/api/share', (route) => route.fulfill({ status: 201, json: { path: '/s/abcdefghijklmnop' } }));
  await page.locator('#btn-share-card').click();
  await expect(page.locator('#share-save-qr')).toBeEnabled();
  await expect(page.locator('#share-url')).toHaveValue(/\/s\/abcdefghijklmnop$/);
  const qrPixels = await page.locator('#share-qr-image').evaluate(async (image) => {
    await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    return { width: canvas.width, height: canvas.height, pixels: [...ctx.getImageData(0, 0, canvas.width, canvas.height).data] };
  });
  const decoded = jsQR(new Uint8ClampedArray(qrPixels.pixels), qrPixels.width, qrPixels.height);
  expect(decoded.data).toBe(await page.locator('#share-url').inputValue());
  let downloaded = page.waitForEvent('download');
  await page.locator('#share-save-qr').click();
  expect((await downloaded).suggestedFilename()).toBe('Celestelvy-QRCode.png');
  await page.locator('#share-tab-card').click();
  await expect(page.locator('#share-save-card')).toBeEnabled();
  const footer = await page.locator('#share-card-image').evaluate(async (image) => {
    await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = 230; canvas.height = 230;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 900, 1601, 230, 230, 0, 0, 230, 230);
    return [...ctx.getImageData(0, 0, 230, 230).data];
  });
  expect(jsQR(new Uint8ClampedArray(footer), 230, 230).data).toBe(decoded.data);
  downloaded = page.waitForEvent('download');
  await page.locator('#share-save-card').click();
  const card = await downloaded;
  expect(card.suggestedFilename()).toBe('Celestelvy-Greeting.png');
  const data = await readFile(await card.path());
  expect(data.readUInt32BE(16)).toBe(1200);
  expect(data.readUInt32BE(20)).toBe(1880);
  await card.saveAs('test-results/share-greeting.png');
  await page.keyboard.press('Escape');
  await expect(page.locator('#share-studio')).not.toBeVisible();
});

test('mobile image sharing uses the prepared PNG file and handles cancellation', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: (input) => {
      window.sharedFile = { name: input.files?.[0]?.name, type: input.files?.[0]?.type, size: input.files?.[0]?.size };
      return Promise.reject(new DOMException('cancelled', 'AbortError'));
    } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.locator('#btn-mobile-share').click();
  await page.locator('#share-tab-card').click();
  await expect(page.locator('#share-send-card')).toBeVisible();
  await page.locator('#share-send-card').click();
  const data = await page.evaluate(() => window.sharedFile);
  expect(data.name).toBe('Celestelvy-Greeting.png');
  expect(data.type).toBe('image/png');
  expect(data.size).toBeGreaterThan(50000);
  await expect(page.locator('#share-studio-status')).toContainText('已取消分享');
  await expect(page.locator('#share-card-image')).toBeVisible();
});

test('large uploads retain 2048px square detail, small images are not enlarged and invalid files show feedback', async ({ page }) => {
  const samples = await page.evaluate(() => {
    const large = document.createElement('canvas'); large.width = 4096; large.height = 2048;
    const ctx = large.getContext('2d');
    ctx.fillStyle = '#debd77'; ctx.fillRect(0, 0, 4096, 2048);
    ctx.fillStyle = '#194533'; ctx.fillRect(0, 0, 1024, 2048); ctx.fillRect(3072, 0, 1024, 2048);
    ctx.fillStyle = '#11291f'; ctx.font = '80px sans-serif'; ctx.fillText('HIGH RESOLUTION', 1350, 1024);
    const small = document.createElement('canvas'); small.width = 64; small.height = 64;
    small.getContext('2d').fillRect(0, 0, 64, 64);
    return [large.toDataURL().split(',')[1], small.toDataURL().split(',')[1]];
  });
  await page.locator('#btn-photos').click();
  await page.locator('#photo-input').setInputFiles(samples.map((data, i) => ({ name: `detail-${i}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })));
  await expect(page.locator('#photo-upload-status')).toContainText('已添加 2 张高清照片');
  const photos = await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => { const req = indexedDB.open('GalaxyTreePhotosDB'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
    const items = await new Promise((resolve) => { const req = database.transaction('photos').objectStore('photos').getAll(); req.onsuccess = () => resolve(req.result); });
    database.close();
    return Promise.all(items.map(async (item) => {
      const image = new Image(); image.src = item.dataUrl; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = 1; canvas.height = 1;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, 1, 1);
      return { width: item.width, height: item.height, originalWidth: item.originalWidth, bytes: item.bytes, pixel: [...ctx.getImageData(0, 0, 1, 1).data] };
    }));
  });
  const large = photos.find(item => item.originalWidth === 4096);
  expect(large.width).toBe(2048); expect(large.height).toBe(2048);
  expect(large.bytes).toBeLessThanOrEqual(2 * 1024 * 1024);
  expect(large.pixel[0]).toBeGreaterThan(190);
  expect(photos.find(item => item.originalWidth === 64).width).toBe(64);
  await page.locator('#photo-input').setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await expect(page.locator('#photo-upload-status')).toContainText('未成功');
  await expect(page.locator('#btn-photo-upload')).toBeEnabled();
});

test('exports a real 1200 × 1600 PNG greeting card', async ({ page }) => {
  await page.waitForTimeout(1000);
  const downloaded = page.waitForEvent('download');
  await page.locator('#btn-save-card').click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('Celestelvy-Christmas.png');
  const data = await readFile(await download.path());
  expect(data.subarray(1, 4).toString()).toBe('PNG');
  expect(data.readUInt32BE(16)).toBe(1200);
  expect(data.readUInt32BE(20)).toBe(1600);
  expect(data.length).toBeGreaterThan(50_000);
  await download.saveAs('test-results/christmas-card.png');
});

for (const viewport of [
    { width: 2560, height: 1440 }, { width: 1920, height: 1080 },
    { width: 1440, height: 900 }, { width: 1280, height: 720 },
    { width: 1024, height: 768 }, { width: 768, height: 1024 },
    { width: 430, height: 932 }, { width: 390, height: 844 },
    { width: 360, height: 640 }, { width: 320, height: 568 },
    { width: 844, height: 390 },
]) {
  test(`full screen layout and appearance panel fit ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(100);
    const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: window.innerWidth, height: document.documentElement.scrollHeight }));
    expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.height).toBeLessThanOrEqual(viewport.height);
    await expect(page.locator('.christmas-countdown')).toBeVisible();
    await expect(page.locator('#appearance-panel')).toBeHidden();
    const save = await page.locator('#btn-save-card').boundingBox();
    expect(save.x).toBeGreaterThanOrEqual(0);
    expect(save.x + save.width).toBeLessThanOrEqual(viewport.width);
    expect(save.y + save.height).toBeLessThanOrEqual(viewport.height);
    await page.locator('#btn-appearance').click();
    await expect(page.locator('#appearance-panel')).toBeVisible();
    await page.waitForTimeout(100);
    const panel = await page.locator('.customizer').boundingBox();
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(viewport.width);
    expect(panel.y).toBeGreaterThanOrEqual(60);
    expect(panel.y + panel.height).toBeLessThanOrEqual(viewport.height);
    if (viewport.width <= 900 && viewport.height > viewport.width) {
      const dock = await page.locator('.workspace-tools').boundingBox();
      const canvas = await page.locator('#scene').boundingBox();
      expect(panel.y + panel.height).toBeLessThanOrEqual(dock.y - 5);
      expect(canvas.y + canvas.height).toBeLessThanOrEqual(panel.y + 1);
      expect(canvas.height).toBeGreaterThan(75);
      const countdown = await page.locator('.christmas-countdown').boundingBox();
      expect(countdown.y + countdown.height).toBeLessThanOrEqual(canvas.y);
    }
    await page.locator('#btn-appearance-close').click();
  });
}

test('mobile controls keep the tree visible and support tabs, outside tap and Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#btn-appearance').click();
  await page.locator('#tab-ambience').click();
  await page.getByRole('switch', { name: '飘雪' }).click();
  await page.locator('#tab-palette').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-ambience')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#appearance-panel')).toBeHidden();
  await expect(page.locator('#btn-appearance')).toBeFocused();
  await page.locator('#btn-appearance').click();
  await page.locator('#scene').click({ position: { x: 100, y: 30 } });
  await expect(page.locator('#appearance-panel')).toBeHidden();
  await page.locator('#btn-photos').click();
  await expect(page.locator('#photo-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#btn-blessing').click();
  await expect(page.locator('#blessing-modal')).toBeVisible();
});

test('photos stay in the browser and can be removed', async ({ page }) => {
  await page.locator('#btn-photos').click();
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6R8sAAAAASUVORK5CYII=', 'base64');
  await page.locator('#photo-input').setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: image });
  await expect(page.locator('#photo-grid img')).toHaveCount(1);
  await page.locator('#btn-photo-close').click();
  await page.reload();
  await page.locator('#btn-photos').click();
  await expect(page.locator('#photo-grid img')).toHaveCount(1);
  await page.locator('#btn-photo-clear').click();
  await expect(page.locator('#photo-grid img')).toHaveCount(0);
  await expect(page.locator('#btn-tree-share')).toBeHidden();
});

test('about credits the author and links to the new source repository', async ({ page }) => {
  await page.locator('#btn-about').click();
  await expect(page.locator('#about-dialog')).toContainText('感谢 @zwxll 大佬的 GitHub 开源项目。');
  await expect(page.locator('#about-dialog a')).toHaveAttribute('href', 'https://github.com/celestelvy/winter-letter-christmas');
  await expect(page.locator('#about-dialog a')).toHaveCount(1);
});

test('Christmas countdown updates with the clock and celebrates December 25', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 24, 23, 59, 57) });
  await page.clock.pauseAt(new Date(2026, 11, 24, 23, 59, 58));
  await page.reload();
  await expect(page.locator('#countdown-days')).toHaveText('00');
  await expect(page.locator('#countdown-seconds')).toHaveText('02');
  await page.clock.fastForward(2000);
  await expect(page.locator('#countdown-label')).toHaveText('圣诞快乐，愿你平安喜乐');
  await expect(page.locator('#countdown-seconds')).toHaveText('00');
});
