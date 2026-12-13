const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function takeScreenshots() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  // Log console messages
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('BROWSER ERROR:', err.message));

  const screenshotDir = path.join(__dirname, 'screenshots');
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  // 1. Route Planner Page (Home)
  console.log('Capturing Route Planner...');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(screenshotDir, '01-route-planner.png'), fullPage: true });

  // 2. Fill form and submit
  console.log('Filling form...');
  await page.fill('input[name="origin"]', 'Chicago, IL');
  await page.fill('input[name="destination"]', 'Dallas, TX');
  await page.fill('input[name="load_weight_lbs"]', '40000');
  // Date and time should be pre-filled with today
  await page.waitForTimeout(500);

  console.log('Submitting form...');
  await page.click('button[type="submit"]');

  // Wait for navigation to results page - increase timeout
  console.log('Waiting for navigation...');
  try {
    await page.waitForURL('**/results/**', { timeout: 120000 });
    console.log('Navigation complete!');
  } catch (e) {
    console.log('Navigation timeout, checking current URL:', page.url());
    await page.screenshot({ path: path.join(screenshotDir, 'error-state.png'), fullPage: true });
  }
  await page.waitForTimeout(3000);

  // 3. Route Results - Main view
  console.log('Capturing Route Results...');
  await page.screenshot({ path: path.join(screenshotDir, '02-route-results-main.png'), fullPage: true });

  // 4. Route Results - With checkpoints expanded
  console.log('Expanding checkpoints...');
  const expandBtn = page.locator('button:has-text("Checkpoints")').first();
  if (await expandBtn.isVisible()) {
    await expandBtn.click();
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: path.join(screenshotDir, '03-route-results-checkpoints.png'), fullPage: true });

  // 5. Route Results - Heatmap panel open
  console.log('Opening heatmap...');
  const heatmapBtn = page.locator('button:has-text("Heatmap")').first();
  if (await heatmapBtn.isVisible()) {
    await heatmapBtn.click();
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: path.join(screenshotDir, '04-route-results-heatmap.png'), fullPage: true });

  // 6. Switch to different route tab
  console.log('Switching route tabs...');
  const routeTabs = page.locator('.route-tab');
  const count = await routeTabs.count();
  for (let i = 0; i < count; i++) {
    await routeTabs.nth(i).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(screenshotDir, `05-route-tab-${i+1}.png`), fullPage: true });
  }

  // 7. History page
  console.log('Navigating to History...');
  await page.goto('http://localhost:5173/history', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(screenshotDir, '06-history.png'), fullPage: true });

  // 8. Mobile view - Route Planner
  console.log('Capturing mobile view...');
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(screenshotDir, '07-mobile-planner.png'), fullPage: true });

  await browser.close();
  console.log('All screenshots captured!');
}

takeScreenshots().catch(console.error);