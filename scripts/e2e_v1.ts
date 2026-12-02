// 垂直切片端到端測試：真實 Chrome，手機與桌機尺寸，從開場玩到結局，再測回溯、平行重玩、存檔、分享卡。
// 用法：npm run build && npx vite preview --port 4173 &  然後 npx tsx scripts/e2e_v1.ts
import { chromium, type Page } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.env.E2E_URL ?? 'http://localhost:4173/';
const OUT = 'test-artifacts/e2e_v1';
mkdirSync(OUT, { recursive: true });
const log: string[] = [];
const say = (s: string) => (console.log(s), log.push(s));
const errors: string[] = [];
const shot = async (page: Page, path: string, full = false) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path, fullPage: full });
};
const BAD = /\{n\}|\{ta\}|\{me\}|undefined|NaN|\[object/;

async function checkText(page: Page, where: string) {
  const t = await page.locator('body').innerText();
  if (BAD.test(t)) errors.push(`${where}: 文字有未代換的佔位符`);
}

async function playToEnd(page: Page, pickIdx: (n: number, step: number) => number, shots: string | null) {
  for (let step = 0; step < 80; step++) {
    if (await page.locator('.ending-title').count()) return step;
    const choices = page.locator('.choice');
    const n = await choices.count();
    if (n) {
      await checkText(page, 'scene ' + step);
      if (shots && step === 0) await shot(page, `${OUT}/${shots}-scene.png`);
      if (shots && step === 3) await shot(page, `${OUT}/${shots}-scene-full.png`, true);
      await choices.nth(pickIdx(n, step)).click();
      await page.waitForSelector('.after .next');
      if (shots && step === 0) await shot(page, `${OUT}/${shots}-after.png`);
      await checkText(page, 'after ' + step);
      await page.locator('.after .next').click();
      continue;
    }
    const end = page.getByRole('button', { name: '看看這一生' });
    if (await end.count()) await end.click();
  }
  throw new Error('沒有走到結局');
}

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome' }));
for (const [name, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 860 }]] as const) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name} pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name} console: ${m.text()}`));
  await page.goto(URL);
  await shot(page, `${OUT}/${name}-01-start.png`);

  if (name === 'mobile') {
    await page.getByRole('button', { name: '我想自己寫開頭' }).click();
    await page.locator('.word').first().click();
    await shot(page, `${OUT}/${name}-02-custom.png`);
    await page.getByRole('button', { name: '就從這裡開始' }).click();
  } else {
    await page.getByRole('button', { name: '隨機抽一段人生' }).click();
  }
  await page.waitForSelector('.who-name');
  await shot(page, `${OUT}/${name}-03-who.png`);
  await page.getByRole('button', { name: '走進這一生' }).click();

  // 玩幾場之後，打開人物與足跡
  let steps = 0;
  for (; steps < 6; steps++) {
    if (steps === 0) await shot(page, `${OUT}/${name}-04-scene.png`);
    await page.locator('.choice').first().click();
    if (steps === 0) await shot(page, `${OUT}/${name}-05-after.png`);
    await page.locator('.after .next').click();
  }
  await page.getByRole('button', { name: '他們' }).click();
  await shot(page, `${OUT}/${name}-06-people.png`);
  await page.locator('.sheet-close').click();
  await page.getByRole('button', { name: '足跡' }).click();
  await shot(page, `${OUT}/${name}-07-trail.png`);
  await page.locator('.sheet-close').click();

  // 存檔：重新整理後可繼續
  const before = await page.locator('.scene-title').innerText();
  await page.reload();
  await page.getByRole('button', { name: /繼續上一段人生/ }).click();
  const afterReload = await page.locator('.scene-title').innerText();
  say(`${name} 存檔續玩：${before === afterReload ? '通過' : '失敗'}（${before}）`);
  if (before !== afterReload) errors.push(`${name} 存檔續玩不一致`);

  const total = await playToEnd(page, (n, i) => (i * 7) % n, name);
  const title = await page.locator('.ending-title').innerText();
  say(`${name} 第一輪結局：${title}（續玩後 ${total} 場）`);
  await checkText(page, 'ending');
  await shot(page, `${OUT}/${name}-08-ending.png`);
  await shot(page, `${OUT}/${name}-09-ending-full.png`, true);

  // 分享卡
  await page.getByRole('button', { name: '做一張分享卡' }).click();
  await page.waitForSelector('.card-out img');
  const src = await page.locator('.card-out img').getAttribute('src');
  writeFileSync(`${OUT}/${name}-10-sharecard.png`, Buffer.from(src!.split(',')[1], 'base64'));
  say(`${name} 分享卡：${src && src.length > 20000 ? '通過' : '失敗'}`);

  // 回到岔路
  const forks = page.locator('.forks button');
  const fc = await forks.count();
  if (fc) {
    await forks.nth(fc - 1).click();
    await page.waitForSelector('.choice');
    const t = await page.locator('.scene-title').innerText();
    say(`${name} 回到岔路：通過（回到「${t}」）`);
    const n2 = await playToEnd(page, (n) => n - 1, null);
    say(`${name} 改走另一條路後的結局：${await page.locator('.ending-title').innerText()}（${n2} 場）`);
  } else say(`${name} 這一輪沒有岔路口`);

  // 平行重玩：同一個開頭
  await page.getByRole('button', { name: '同一個開頭，再活一次' }).click();
  await page.waitForSelector('.who-name');
  say(`${name} 平行重玩：通過（${await page.locator('.who-name').innerText()}）`);
  await page.getByRole('button', { name: '走進這一生' }).click();
  const n3 = await playToEnd(page, () => 0, null);
  say(`${name} 平行人生結局：${await page.locator('.ending-title').innerText()}（${n3} 場）`);
  await ctx.close();
}
await browser.close();
say(errors.length ? `錯誤 ${errors.length} 個：\n` + [...new Set(errors)].join('\n') : '沒有任何錯誤、主控台錯誤或未代換文字');
writeFileSync(`${OUT}/log.txt`, log.join('\n'));
process.exit(errors.length ? 1 : 0);
