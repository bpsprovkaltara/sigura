import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');

// Icon sizes needed for PWA
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const maskableSizes = [192, 512];

// Create a simple icon with gradient background and text
async function createBaseIcon() {
  const size = 512;

  // Create SVG with gradient and text
  const svg = `
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#2563eb;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#1e40af;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="${size}" height="${size}" fill="url(#grad)" />
      <text x="50%" y="45%" font-family="Arial, sans-serif" font-size="180" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="middle">SE</text>
      <text x="50%" y="65%" font-family="Arial, sans-serif" font-size="100" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="middle">2026</text>
    </svg>
  `;

  return Buffer.from(svg);
}

// Create maskable icon (with safe zone padding)
async function createMaskableIcon() {
  const size = 512;
  const padding = 80; // Safe zone padding

  const svg = `
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#2563eb;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#1e40af;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="${size}" height="${size}" fill="url(#grad)" />
      <g transform="translate(${padding}, ${padding})">
        <text x="50%" y="45%" font-family="Arial, sans-serif" font-size="140" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="middle">SE</text>
        <text x="50%" y="65%" font-family="Arial, sans-serif" font-size="80" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="middle">2026</text>
      </g>
    </svg>
  `;

  return Buffer.from(svg);
}

async function generateIcons() {
  console.log('Generating PWA icons...\n');

  // Create base icon
  const baseIcon = await createBaseIcon();

  // Generate regular icons
  for (const size of sizes) {
    const outputPath = path.join(publicDir, `icon-${size}x${size}.png`);
    await sharp(baseIcon)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`✓ Generated icon-${size}x${size}.png`);
  }

  // Generate maskable icons
  const maskableIcon = await createMaskableIcon();
  for (const size of maskableSizes) {
    const outputPath = path.join(publicDir, `icon-maskable-${size}x${size}.png`);
    await sharp(maskableIcon)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`✓ Generated icon-maskable-${size}x${size}.png`);
  }

  // Generate apple-touch-icon
  const appleTouchIcon = path.join(publicDir, 'apple-touch-icon.png');
  await sharp(baseIcon)
    .resize(180, 180)
    .png()
    .toFile(appleTouchIcon);
  console.log(`✓ Generated apple-touch-icon.png`);

  // Generate favicon
  const favicon = path.join(publicDir, 'favicon.ico');
  await sharp(baseIcon)
    .resize(32, 32)
    .png()
    .toFile(favicon.replace('.ico', '.png'));
  console.log(`✓ Generated favicon.png`);

  console.log('\n✅ All PWA icons generated successfully!');
  console.log('\nIcons created:');
  console.log('- Regular icons:', sizes.map(s => `${s}x${s}`).join(', '));
  console.log('- Maskable icons:', maskableSizes.map(s => `${s}x${s}`).join(', '));
  console.log('- Apple touch icon: 180x180');
  console.log('- Favicon: 32x32');
}

generateIcons().catch(console.error);
