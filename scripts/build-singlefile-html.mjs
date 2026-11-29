import fs from 'fs';
import path from 'path';

const distDir = path.resolve('dist');
const outDir = path.resolve('dist-html');
const indexHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexHtmlPath)) {
  console.error('dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

let html = fs.readFileSync(indexHtmlPath, 'utf8');

// Inline favicon & apple-touch-icon as data URIs
for (const iconName of ['favicon.png', 'apple-touch-icon.png']) {
  const iconPath = path.join(distDir, iconName);
  if (fs.existsSync(iconPath)) {
    const b64 = fs.readFileSync(iconPath).toString('base64');
    const dataUri = `data:image/png;base64,${b64}`;
    html = html.replace(new RegExp(`/${iconName}`, 'g'), () => dataUri);
  }
}

// Remove PWA manifest link (not applicable for standalone file:// HTML)
html = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '');

// Inline all stylesheet <link rel="stylesheet" href="/assets/...">
html = html.replace(
  /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']\/?(assets\/[^"']+)["'][^>]*>/gi,
  (_match, assetRelPath) => {
    const cssPath = path.join(distDir, assetRelPath);
    if (!fs.existsSync(cssPath)) return _match;
    const css = fs.readFileSync(cssPath, 'utf8').replace(/<\/style/gi, '<\\/style');
    return `<style>${css}</style>`;
  }
);

// Extract main module script tags and inline them at the end of <body>
const inlinedScripts = [];
html = html.replace(
  /<script\b[^>]*type=["']module["'][^>]*src=["']\/?(assets\/[^"']+)["'][^>]*><\/script>\s*/gi,
  (_match, assetRelPath) => {
    const jsPath = path.join(distDir, assetRelPath);
    if (!fs.existsSync(jsPath)) return _match;
    const js = fs.readFileSync(jsPath, 'utf8').replace(/<\/script/gi, '<\\/script');
    inlinedScripts.push(js);
    return '';
  }
);

// Embed pdf.worker.min-*.mjs as Base64 so PDF import works even from file://
const assetsDir = path.join(distDir, 'assets');
let workerBootstrap = 'window.__SINGLEFILE_HTML__ = true;';
if (fs.existsSync(assetsDir)) {
  const workerFile = fs
    .readdirSync(assetsDir)
    .find((f) => /^pdf\.worker\.min.*\.mjs$/i.test(f));
  if (workerFile) {
    const workerB64 = fs.readFileSync(path.join(assetsDir, workerFile)).toString('base64');
    workerBootstrap += `window.__PDF_WORKER_B64__ = "${workerB64}";`;
  }
}

const scriptPayload = [
  `<script>${workerBootstrap}</script>`,
  ...inlinedScripts.map((js) => `<script type="module">${js}</script>`),
].join('\n    ');

html = html.replace(/<\/body>/i, () => `    ${scriptPayload}\n  </body>`);

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'seduc-ma-planner.html');
fs.writeFileSync(outFile, html, 'utf8');

const sizeMb = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
console.log(`Generated standalone HTML: ${outFile} (${sizeMb} MB)`);
