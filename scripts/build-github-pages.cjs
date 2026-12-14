// Prepare a static project-site bundle for https://lgonzalh.github.io/lantonium/.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist', 'github-pages');
const basePath = '/lantonium';
const officialOrigin = 'https://lgonzalh.github.io/lantonium';
const publicFiles = [
  'index.html',
  'proyectos.html',
  'privacy.html',
  'license/index.html',
  '404.html',
  'robots.txt',
  'sitemap.xml'
];
const cleanRoutes = [
  ['proyectos.html', 'proyectos/index.html'],
  ['privacy.html', 'privacy/index.html'],
  ['en/projects.html', 'en/projects/index.html'],
  ['en/privacy.html', 'en/privacy/index.html'],
  ['en/license.html', 'en/license/index.html']
];

const prefixed = match => `${match.slice(0, -1)}${basePath}/`;

function rewriteHtml(source) {
  let out = String(source);
  // HTML attributes such as href, src, data-preview-src, and CSS-style selectors.
  out = out.replace(/(\b(?:href\^?|src|srcset|action|poster|data-[\w-]+)\s*=\s*["'])\/(?!\/|lantonium(?:\/|["']))/gi, (_, prefix) => `${prefix}${basePath}/`);
  // JSON values and JavaScript string literals that begin with a site-root path.
  out = out.replace(/(["'])\/(?!\/|lantonium(?:\/|["']))/g, prefixed);
  // Inline CSS URLs, if any are added later.
  out = out.replace(/(url\(\s*["']?)\/(?!\/|lantonium(?:\/|["'\/]))/gi, (_, prefix) => `${prefix}${basePath}/`);
  return out;
}

function listHtmlFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? listHtmlFiles(target) : entry.name.endsWith('.html') ? [target] : [];
  });
}

function write(relativePath, contents) {
  const target = path.join(output, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents);
}

function main() {
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });

  for (const file of publicFiles) {
    const destination = path.join(output, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(root, file), destination);
  }
  for (const directory of ['assets', 'en']) {
    fs.cpSync(path.join(root, directory), path.join(output, directory), { recursive: true });
  }

  for (const file of listHtmlFiles(output)) {
    const source = fs.readFileSync(file, 'utf8');
    const rewritten = rewriteHtml(source);
    if (rewritten.includes('https://lantonium.com')) {
      throw new Error(`The retired domain remains in ${path.relative(output, file)}`);
    }
    if (/(?:href|src|data-[\w-]+)="\/(?!lantonium(?:\/|"))/.test(rewritten)) {
      throw new Error(`An unprefixed root URL remains in ${path.relative(output, file)}`);
    }
    fs.writeFileSync(file, rewritten);
  }

  for (const [source, target] of cleanRoutes) {
    const destination = path.join(output, target);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(output, source), destination);
  }
  write('.nojekyll', '');
  console.log(`GitHub Pages bundle ready: ${path.relative(root, output)} (${officialOrigin}/)`);
}

if (require.main === module) main();
module.exports = { basePath, officialOrigin, rewriteHtml, cleanRoutes, output };
