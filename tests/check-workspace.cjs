const assert = require('node:assert/strict');
const path = require('node:path');

exports.checkWorkspace = async (browser, base, output) => {
  const errors = [];
  for (const viewport of [
    { width: 390, height: 844 }, { width: 1280, height: 800 },
    { width: 320, height: 568 }, { width: 768, height: 1024 },
    { width: 1024, height: 768 }, { width: 1920, height: 1080 },
  ]) {
    const context = await browser.newContext({ viewport, timezoneId: 'Asia/Kuala_Lumpur', reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install({ time: new Date('2026-09-30T09:41:00+08:00') });
    await page.goto(`${base}/?workspace=reference`);
    await page.getByRole('heading', { level: 1, name: 'Cash Flow', exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);

    const checkGeometry = async () => {
      const overflow = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth > innerWidth,
        elements: [...document.querySelectorAll('.spending button, .spending strong, .payment-breakdown, .workspace-icon-button, .workspace-nav-item')]
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.x < -1 || rect.right > innerWidth + 1 || element.scrollWidth > element.clientWidth + 2);
          }).map((element) => element.className),
      }));
      assert.deepEqual(overflow, { page: false, elements: [] }, `No overflow at ${viewport.width}`);
      const icons = await page.locator('.workspace-nav-item svg, .workspace-icon-button svg').evaluateAll((elements) =>
        elements.map((element) => ({ width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height, paths: element.childElementCount })));
      assert.ok(icons.every((icon) => icon.width === 20 && icon.height === 20 && icon.paths > 0), 'All Lucide assets have non-empty, correct geometry');
    };
    await checkGeometry();
    await page.screenshot({ path: path.join(output, `cash-flow-${viewport.width}.png`), fullPage: true });
    if (viewport.width === 390) {
      const panel = await page.locator('.spending').boundingBox();
      const navBox = await page.locator('.workspace-navigation').boundingBox();
      assert.ok(panel.y + panel.height <= navBox.y, 'All four categories fit above the phone navigation');
    }
    const content = page.locator('main');
    const nav = page.getByRole('navigation', { name: 'Primary navigation' });
    assert.deepEqual(await nav.locator('.workspace-nav-item').allTextContents(), ['Cash Flow', 'Invest']);
    assert.equal(await nav.locator('[aria-current="page"]').innerText(), 'Cash Flow');
    assert.ok(await page.evaluate(() => document.querySelector('.spending').getBoundingClientRect().y <
      document.querySelector('.workspace-tabs').getBoundingClientRect().y), 'Category chart precedes the transaction list');
    const spending = content.getByRole('region', { name: 'Spending by category' });
    const categories = spending.locator('.spending-row');
    assert.match(await spending.innerText(), /4,520\.00/);
    assert.match(await categories.first().innerText(), /Bills[\s\S]*3,161\.50[\s\S]*69\.9%/);
    assert.doesNotMatch(await spending.innerText(), /Salary|Wallet top-up/);
    assert.equal(await spending.getByRole('button', { name: /^(Paid|Purchases)$/ }).count(), 0);
    assert.match(await spending.locator('.payment-breakdown').innerText(), /Unpaid card purchases[\s\S]*− RM 1,260\.00[\s\S]*Money out[\s\S]*3,260\.00/);
    await categories.filter({ hasText: 'Shopping' }).click();
    const purchases = page.getByRole('dialog', { name: 'Shopping transactions' });
    assert.match(await purchases.innerText(), /1,260\.00/);
    assert.equal(await purchases.getByRole('button', { name: 'Edit transaction' }).count(), 2);
    await purchases.getByRole('button', { name: 'Close category details' }).click();
    assert.match(await content.innerText(), /23,280/);
    assert.doesNotMatch(await content.innerText(), /24,860|Funding/);
    assert.match(await content.innerText(), /8,500/);
    assert.match(await content.innerText(), /3,260/);
    const balances = page.getByRole('button', { name: /Net balance/ });
    await balances.click();
    const snapshot = page.getByRole('dialog', { name: 'Account balances' });
    await snapshot.waitFor();
    assert.match(await snapshot.innerText(), /Net balance[\s\S]*23,280[\s\S]*Cash and wallets[\s\S]*24,540[\s\S]*Credit cards[\s\S]*−RM 1,260/);
    assert.equal(await snapshot.locator('.account-share').count(), 3);
    await page.screenshot({ path: path.join(output, 'balances-' + viewport.width + '.png') });
    await snapshot.getByRole('button', { name: 'Hide account balances' }).click();
    assert.doesNotMatch(await snapshot.innerText(), /RM \d|%|Amount owed/);
    assert.equal(await snapshot.locator('.account-share, .overview-negative').count(), 0);
    await snapshot.getByRole('button', { name: 'Show account balances' }).click();
    await page.keyboard.press('Escape');
    await snapshot.waitFor({ state: 'hidden' });
    assert.equal(await balances.evaluate(el => el === document.activeElement), true);
    await page.getByRole('button', { name: 'Hide values', exact: true }).click();
    assert.doesNotMatch(await content.innerText(), /23,280|8,500|3,260|980|1,260/);
    assert.equal(await spending.locator('.payment-breakdown').count(), 0);
    assert.equal(await spending.locator('.spending-chart, .spending-row').count(), 0);
    assert.doesNotMatch(await spending.innerText(), /4,520|3,161|69\.9%|Bills|Shopping/);
    await page.getByRole('button', { name: 'Show values', exact: true }).click();
    const add = page.getByRole('button', { name: 'Add transaction', exact: true });
    await add.click();
    await page.getByRole('dialog', { name: 'Add transaction' }).waitFor();
    await page.getByRole('button', { name: 'Close transaction form' }).click();
    await page.getByRole('button', { name: 'View cards' }).click();
    await page.getByRole('dialog', { name: 'Unpaid card balances' }).waitFor();
    await page.getByRole('button', { name: 'Close card details' }).click();
    await nav.getByRole('button', { name: 'Invest', exact: true }).click();
    await page.getByRole('heading', { name: 'Active holdings' }).waitFor();
    assert.match(await content.innerText(), /24,860/);
    assert.doesNotMatch(await content.innerText(), /Funding|Conversions/);
    await nav.getByRole('button', { name: 'Cash Flow', exact: true }).click();
    await page.getByRole('button', { name: 'Previous month' }).click();
    assert.match(await spending.innerText(), /August 2026/);
    assert.match(await balances.innerText(), /23,280/, 'A historical month does not change current balances');
    assert.match(await spending.innerText(), /No purchases recorded/);
    assert.equal(await spending.locator('.payment-breakdown').count(), 0);
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: /View all 7 records/ }).click();
    await page.getByRole('dialog', { name: 'Full Transaction List' }).waitFor();
    await page.getByRole('button', { name: 'Close transaction history' }).click();
    await page.locator('.workspace-sync:visible, .workspace-mobile-sync button:visible').click();
    assert.match(await page.locator('.workspace-topbar').innerText(), /Sync incomplete/);
    assert.match(await content.innerText(), /23,280/);

    for (const variant of ['empty', 'missing', 'long', 'demo']) {
      await page.goto(`${base}/?workspace=${variant}`);
      await page.getByRole('heading', { level: 1, name: 'Cash Flow', exact: true }).waitFor();
      await checkGeometry();
      if (variant === 'missing') assert.match(await content.innerText(), /unavailable/);
      if (variant === 'demo') assert.equal(await page.getByRole('button', { name: 'Add transaction', exact: true }).isDisabled(), true);
      for (const module of ['Cash Flow', 'Invest']) {
        await nav.getByRole('button', { name: module, exact: true }).click();
        const geometry = await page.evaluate(() => ({
          page: document.documentElement.scrollWidth > innerWidth,
          elements: [...document.querySelectorAll('.workspace-metric, .workspace-table, .workspace-tabs, .workspace-credit-row, .workspace-account-row')]
            .filter((element) => element.getBoundingClientRect().width > 0 && element.scrollWidth > element.clientWidth + 2)
            .map((element) => element.className),
        }));
        assert.deepEqual(geometry, { page: false, elements: [] }, `${module} ${variant} fits ${viewport.width}px`);
        if (variant === 'missing' || variant === 'demo') {
          assert.equal(await page.locator('.workspace-header-action').isDisabled(), true);
        }
        if (module === 'Cash Flow' && variant !== 'missing') {
          await balances.click();
          await snapshot.waitFor();
          assert.ok(await snapshot.evaluate(dialog =>
            [...dialog.querySelectorAll('.account-panel, .account-ledger, .workspace-account-row, .account-scroll')]
              .every(el => el.scrollWidth <= el.clientWidth + 1)), 'Account balances fit the dialog');
          if (variant === 'empty') assert.match(await snapshot.innerText(), /No accounts/);
          await snapshot.getByRole('button', { name: 'Close account balances' }).click();
          await page.getByRole('tab', { name: 'Accounts', exact: true }).click();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Account names and balances fit');
          await page.getByRole('tab', { name: 'Auto-debits', exact: true }).click();
          if (variant === 'demo') assert.equal(await page.getByRole('button', { name: 'Add rule' }).isDisabled(), true);
          await page.getByRole('tab', { name: 'Activity', exact: true }).click();
        }
      }
    }
    await page.goto(`${base}/?workspace=loading`);
    await page.getByRole('heading', { level: 1, name: 'Cash Flow', exact: true }).waitFor();
    assert.equal(await spending.count(), 0, 'Loading shows placeholders instead of financial zeroes');
    assert.equal(await page.locator('.workspace-header-action').isDisabled(), true);
    await context.close();
    console.log(`PASS Workspace ${viewport.width}x${viewport.height}: reference, privacy, navigation, forms, empty, unavailable, long values, read-only`);
  }
  assert.deepEqual(errors, [], 'Workspace has no browser runtime errors');
};
