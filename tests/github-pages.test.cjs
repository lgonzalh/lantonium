const test = require('node:test');
const assert = require('node:assert/strict');
const { rewriteHtml, officialOrigin } = require('../scripts/build-github-pages.cjs');

test('GitHub Pages bundle prefixes internal URLs without touching external URLs', () => {
  const input = [
    '<link rel="stylesheet" href="/assets/css/site.css">',
    '<a href="/?proyecto=condor" data-preview-src="/assets/img/condor.jpg">Condor</a>',
    '<script id="catalog" type="application/json">{"src":"/assets/img/condor.jpg"}</script>',
    '<script>if(!location.pathname.startsWith(\'/en/\'))return;document.querySelectorAll(\'a[href^="/#"]\').forEach(a=>a.setAttribute(\'href\',a.getAttribute(\'href\').replace(\'/#\',\'/en/#\')));document.querySelectorAll(\'a[href="/privacy"]\');</script>',
    `<a href="${officialOrigin}/en/">English</a><a href="https://github.com/lgonzalh">GitHub</a>`
  ].join('\n');

  const output = rewriteHtml(input);
  assert.match(output, /href="\/lantonium\/assets\/css\/site\.css"/);
  assert.match(output, /href="\/lantonium\/\?proyecto=condor"/);
  assert.match(output, /data-preview-src="\/lantonium\/assets\/img\/condor\.jpg"/);
  assert.match(output, /"src":"\/lantonium\/assets\/img\/condor\.jpg"/);
  assert.match(output, /startsWith\('\/lantonium\/en\/'\)/);
  assert.match(output, /href\^="\/lantonium\/#"/);
  assert.match(output, /replace\('\/lantonium\/#','\/lantonium\/en\/#'\)/);
  assert.match(output, /href="\/lantonium\/privacy"/);
  assert.match(output, /href="https:\/\/github\.com\/lgonzalh"/);
  assert.equal(rewriteHtml(output), output);
});
