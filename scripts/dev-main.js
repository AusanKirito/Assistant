const esbuild = require('esbuild');

function copyBallHtml() {
  const src = path.join(__dirname, '..', 'src', 'main', 'ball.html');
  const dest = path.join(__dirname, '..', 'dist', 'main', 'ball.html');
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(src, dest);
  console.log('[main] ball.html copied');
}

const ctx = esbuild.context({
  entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts', 'ball-preload': 'src/preload/ball-preload.ts' },
  bundle: true,
  platform: 'node',
  target: 'node20',
  outdir: 'dist/main',
  external: ['electron', 'mammoth', 'xlsx', 'pdf-parse', 'adm-zip', 'docx', 'pdfkit'],
  sourcemap: true,
  tsconfig: 'tsconfig.json',
});

// Copy sql.js WASM file
const fs = require('fs');
const path = require('path');
function copyWasm() {
  const src = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  const dest = path.join(__dirname, '..', 'dist', 'main', 'sql-wasm.wasm');
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(src, dest);
  console.log('[main] sql-wasm.wasm copied');
}

ctx.then((c) => {
  c.watch();
  console.log('[main] Watching for changes...');
  // Start electron after first build
  c.rebuild().then(() => {
    copyWasm();
    copyBallHtml();
    const electron = require('child_process').spawn(
      require('electron'),
      ['.'],
      { stdio: 'inherit', shell: true }
    );
    electron.on('close', () => {
      c.dispose();
      process.exit(0);
    });
  });
});
