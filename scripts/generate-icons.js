const sharp = require('sharp');
const toIco = require('to-ico');
const fs = require('fs');
const path = require('path');

const resourcesDir = path.join(__dirname, '..', 'resources');
const inputPath = path.join(resourcesDir, 'tb.jpg');

async function main() {
  // Generate PNG icon (256x256)
  const pngBuf = await sharp(inputPath)
    .resize(256, 256)
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(resourcesDir, 'icon.png'), pngBuf);
  console.log('Created resources/icon.png (256x256)');

  // Generate ICO icon (requires PNG input for to-ico)
  // Create multiple sizes for best quality
  const sizes = [256, 128, 64, 48, 32, 16];
  const pngs = await Promise.all(
    sizes.map(size =>
      sharp(inputPath)
        .resize(size, size)
        .png()
        .toBuffer()
    )
  );

  // to-ico works best with 256x256 PNG
  const icoBuf = await toIco(pngs);
  fs.writeFileSync(path.join(resourcesDir, 'icon.ico'), icoBuf);
  console.log('Created resources/icon.ico (multi-size)');
}

main().catch(err => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
