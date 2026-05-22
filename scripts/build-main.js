const esbuild = require('esbuild');

const fs = require('fs');
const path = require('path');

function copyWasm() {
  const src = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  const dest = path.join(__dirname, '..', 'dist', 'main', 'sql-wasm.wasm');
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyBallHtml() {
  const src = path.join(__dirname, '..', 'src', 'main', 'ball.html');
  const dest = path.join(__dirname, '..', 'dist', 'main', 'ball.html');
  fs.copyFileSync(src, dest);
}

esbuild.build({
  entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts', 'ball-preload': 'src/preload/ball-preload.ts' },
  bundle: true,
  platform: 'node',
  target: 'node20',
  outdir: 'dist/main',
  external: ['electron', 'mammoth', 'xlsx', 'pdf-parse', 'adm-zip', 'docx', 'pdfkit'],
  sourcemap: false,
  minify: true,
  tsconfig: 'tsconfig.json',
}).then(() => { copyWasm(); copyBallHtml(); console.log('[main] Build complete'); });
