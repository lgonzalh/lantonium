const test = require('node:test');
const assert = require('node:assert/strict');
const { openSite } = require('./helpers/browser.cjs');

test('late preview images cannot overwrite the most recently selected project', async () => {
  const site = await openSite();
  let releaseSlow;
  try {
    const page = await site.browser.newPage({ reducedMotion: 'reduce' });
    // Routing disables the browser HTTP cache. Gate the first image until the
    // second selection has already rendered, rather than relying on network speed.
    const slowImage = '/assets/img/sevetco/web/02-panel.png';
    const fastImage = '/assets/img/pixelados/03-editor.png';
    let signalSlow;
    const slowRequested = new Promise(resolve => { signalSlow = resolve; });
    const slowGate = new Promise(resolve => { releaseSlow = resolve; });
    await page.route(`**${slowImage}`, async route => {
      signalSlow();
      await slowGate;
      await route.continue();
    });
    // Force the random initial feature to choose SEVETCO, whose image is gated
    // above. DOM readiness must not wait for that intentionally blocked request.
    await page.addInitScript(() => { Math.random = () => 2 / 15; });
    await page.goto(site.url, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-project-key="sevetco"]').dispatchEvent('pointerenter');
    await slowRequested;
    await page.locator('[data-project-key="pixelados"]').dispatchEvent('pointerenter');
    await page.waitForFunction(src => document.querySelector('#project-preview-image').getAttribute('src') === src, fastImage);
    const slowFinished = page.waitForEvent('requestfinished', request => request.url().endsWith(slowImage));
    releaseSlow();
    await slowFinished;
    // Let the image load callback and its animation-frame updates complete.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.locator('.project-row.is-active').getAttribute('data-project-key'), 'pixelados');
    assert.equal(await page.locator('#preview-title').textContent(), 'Pixelados');
    assert.equal(await page.locator('#project-preview-image').getAttribute('src'), fastImage);
    assert.equal(await page.locator('#project-preview-image').getAttribute('alt'), 'Pixelados');
  } finally {
    releaseSlow?.();
    await site.close();
  }
});

test('home rotates the featured project on every load and keeps both previews synchronized', async () => {
  const site = await openSite();
  try {
    const page = await site.browser.newPage({ reducedMotion: 'reduce' });
    const snapshot = async () => {
      await page.waitForFunction(() => {
        const row = document.querySelector('.project-row.is-active');
        return row && document.querySelector('#project-preview-image')?.getAttribute('src') === row.dataset.previewSrc;
      });
      return page.evaluate(() => {
        const row = document.querySelector('.project-row.is-active');
        const title = row.querySelector('h3').textContent.trim();
        const text = id => document.getElementById(id)?.textContent.trim();
        return {
          key: row.dataset.projectKey,
          title,
          index: row.dataset.projectIndex,
          type: row.dataset.projectType,
          status: row.querySelector('.row-status').textContent.trim(),
          source: row.dataset.previewSrc,
          alt: row.dataset.previewAlt,
          heroLabel: text('hero-project-label'),
          heroStatus: text('hero-project-status'),
          heroCounter: text('hero-project-counter'),
          heroFeature: text('hero-project-feature'),
          heroName: text('hero-project-name'),
          heroDescription: text('hero-project-description'),
          heroSource: document.getElementById('hero-project-image').getAttribute('src'),
          heroAlt: document.getElementById('hero-project-image').alt,
          heroAria: document.getElementById('hero-project-art').getAttribute('aria-label'),
          previewTitle: text('preview-title'),
          previewIndex: text('preview-index'),
          previewType: text('preview-type')
        };
      });
    };
    const projects = require('../content/projects.json');
    let previous = null;
    for (let visit = 0; visit < 4; visit += 1) {
      if (visit === 0) await page.goto(site.url);
      else await page.reload();
      const state = await snapshot();
      assert.ok(projects.some(project => project.id === state.key));
      assert.notEqual(state.key, previous, 'reloading should not repeat the previous featured project');
      assert.equal(state.heroLabel, `PROYECTO · ${state.index}`);
      assert.equal(state.heroStatus, state.status);
      assert.equal(state.heroCounter, `${state.index} / 15`);
      assert.equal(state.heroFeature, 'DESTACADO');
      assert.equal(state.heroName, state.title);
      assert.equal(state.heroDescription, state.type);
      assert.equal(state.heroSource, state.source);
      assert.equal(state.heroAlt, state.alt);
      assert.equal(state.heroAria, `Vista de ${state.title}, proyecto destacado`);
      assert.equal(state.previewTitle, state.title);
      assert.equal(state.previewIndex, state.index);
      assert.equal(state.previewType, state.type);
      previous = state.key;
    }

    await page.goto(`${site.url}/en/`);
    const english = await snapshot();
    assert.notEqual(english.key, previous);
    assert.equal(english.heroLabel, `PROJECT · ${english.index}`);
    assert.equal(english.heroFeature, 'FEATURED');
    assert.equal(english.heroAria, `Preview of ${english.title}, featured project`);
    assert.equal(english.heroDescription, english.type);
    assert.equal(english.heroStatus, english.status);
    assert.equal(english.previewTitle, english.title);
  } finally {
    await site.close();
  }
});
