// 端到端遊玩測試：用真實 Chrome（手機尺寸）從首頁玩完一整局，並測試存檔、回溯與分享卡。
// 用法：先 `npm run build && npx vite preview --port 4173`，再 `npm run e2e`
import { chromium, type Page } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.env.E2E_URL ?? 'http://localhost:4173/';
const OUT = 'test-artifacts/e2e';
mkdirSync(OUT, { recursive: true });
const log: string[] = [];
const say = (s: string) => {
  console.log(s);
  log.push(s);
};

async function playUntilEnd(page: Page, maxSteps = 200, shots = false) {
  let steps = 0;
  while (steps < maxSteps) {
    if (await page.locator('.ending-hero').count()) return steps;
    const live = page.getByRole('button', { name: '活這一生' });
    if (await live.count()) {
      await live.click();
      continue;
    }
    const cont = page.getByRole('button', { name: /^(繼續|走到人生的盡頭|回顧這一生)$/ });
    if (await cont.count()) {
      await cont.first().click();
      continue;
    }
    const cwRead = page.getByRole('button', { name: '繼續閱讀' });
    if (await cwRead.count()) {
      await cwRead.click();
      continue;
    }
    const choices = page.locator('.choices .btn');
    const n = await choices.count();
    if (n === 0) throw new Error('no choices and no continue button at step ' + steps);
    const k = Math.floor(Math.random() * n);
    if (shots && steps === 2) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/03-scene.png`, fullPage: true });
    }
    await choices.nth(k).click();
    if (shots && steps === 2) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/04-result.png`, fullPage: true });
    }
    steps++;
  }
  throw new Error('did not reach ending in ' + maxSteps + ' steps');
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));

  await page.goto(URL);
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${OUT}/01-title.png` });
  await page.getByRole('button', { name: '開始', exact: true }).click();
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${OUT}/01b-identity.png`, fullPage: true });
  await page.getByRole('button', { name: '換一個人生' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '想用自己的設定？' }).click();
  await page.getByRole('button', { name: /成為自己/ }).click();
  await page.screenshot({ path: `${OUT}/02-setup.png`, fullPage: true });
  await page.getByRole('button', { name: '女性' }).first().click();
  await page.getByRole('button', { name: '開始', exact: true }).click();
  await page.getByRole('button', { name: '活這一生' }).click();
  say('✓ 一鍵開始 → 身份揭曉 → 換一個人生 → 自訂設定開局');

  // 玩幾步後重新整理，測試存檔
  const choices = page.locator('.choices .btn');
  await choices.first().waitFor();
  for (let i = 0; i < 3; i++) {
    await page.locator('.choices .btn').first().click();
    await page.getByRole('button', { name: /^(繼續|走到人生的盡頭)$/ }).click();
  }
  const ageBefore = await page.locator('.topbar .age').innerText();
  await page.reload();
  await page.getByRole('button', { name: /繼續上一段人生/ }).click();
  const ageAfter = await page.locator('.topbar .age').innerText();
  say(`✓ 重新整理後可繼續：${ageBefore} → ${ageAfter}`);
  if (ageBefore !== ageAfter) throw new Error('save/restore age mismatch');

  // 人物與足跡面板
  await page.getByRole('button', { name: '人', exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/05-people.png` });
  await page.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });
  await page.getByRole('button', { name: '足跡', exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/06-path.png` });
  await page.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });

  const steps = await playUntilEnd(page, 250, true);
  say(`✓ 第一局玩到結局，共 ${steps + 3} 次選擇`);
  await page.waitForTimeout(1500); // 等平行宇宙推演
  const title = await page.locator('.ending-hero h1').innerText();
  say(`  結局：${title}`);
  await page.screenshot({ path: `${OUT}/07-ending.png`, fullPage: true });
  const roads = await page.locator('text=沒有選擇的那條路').count();
  say(`  「沒有選擇的那條路」區塊：${roads ? '有' : '無'}`);

  // 下載分享卡
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下載分享卡' }).click()]);
  await dl.saveAs(`${OUT}/08-sharecard.png`);
  say(`✓ 分享卡已下載：${dl.suggestedFilename()}`);

  // 回到岔路
  const cross = page.getByRole('button', { name: /回到某個人生岔路/ });
  if (await cross.count()) {
    await cross.click();
    await page.locator('.tl .linkbtn').first().click();
    await page.locator('.scene h2').waitFor();
    const h = await page.locator('.scene h2').innerText();
    say(`✓ 回到岔路：落在「${h}」`);
    await page.screenshot({ path: `${OUT}/09-rewind.png` });
    const st2 = await playUntilEnd(page, 250);
    await page.waitForTimeout(1200);
    say(`✓ 平行宇宙第二局玩到結局（${st2} 次選擇）：${await page.locator('.ending-hero h1').innerText()}`);
  } else say('- 本局沒有岔路，略過回溯測試');

  // 比較
  await page.getByRole('button', { name: /比較平行宇宙/ }).click();
  await page.screenshot({ path: `${OUT}/10-compare.png`, fullPage: true });
  const cols = await page.locator('.cmp .col').count();
  say(`✓ 平行宇宙比較頁：並排 ${cols} 段人生`);
  await page.getByRole('button', { name: /人生圖鑑/ }).click();
  await page.screenshot({ path: `${OUT}/11-collection.png`, fullPage: true });

  // 隨機人生 + 桌面尺寸
  const desk = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const dp = await desk.newPage();
  dp.on('pageerror', (e) => errors.push('pageerror(desktop): ' + e.message));
  await dp.goto(URL);
  await dp.getByRole('button', { name: '開始', exact: true }).click();
  await dp.waitForTimeout(2600);
  await dp.screenshot({ path: `${OUT}/12b-desktop-identity.png` });
  await dp.getByRole('button', { name: '活這一生' }).click();
  await dp.screenshot({ path: `${OUT}/12-desktop-scene.png` });
  const s3 = await playUntilEnd(dp, 250);
  await dp.waitForTimeout(1200);
  say(`✓ 桌面版隨機人生玩到結局（${s3} 次選擇）：${await dp.locator('.ending-hero h1').innerText()}`);

  say(errors.length ? `✗ 瀏覽器錯誤 ${errors.length} 筆：\n${errors.join('\n')}` : '✓ 全程無 JavaScript 錯誤');
  writeFileSync(`${OUT}/e2e_log.txt`, log.join('\n'));
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => {
  console.error('E2E FAILED:', e);
  writeFileSync(`${OUT}/e2e_log.txt`, log.join('\n') + '\nFAILED: ' + e);
  process.exit(1);
});
