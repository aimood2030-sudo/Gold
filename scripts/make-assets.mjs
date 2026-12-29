/**
 * يولّد أصول الهوية: أيقونات PWA + apple-touch-icon + صورة المشاركة (OG).
 *
 *   pnpm assets
 *
 * يستخدم خط IBM Plex Sans Arabic المثبّت محليًا (بتفكيك woff2 → ttf) حتى تُرسم
 * النصوص العربية بشكل صحيح بدون أي خدمة خارجية أو خطوط النظام.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import woff2 from "wawoff2";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "client", "public");
const FONT_DIR = path.join(ROOT, "node_modules", "@fontsource", "ibm-plex-sans-arabic", "files");

const GOLD = "#d9a441";
const GOLD_LIGHT = "#f0ca70";
const BG = "#0b0b0d";
const INK = "#1a1307";
const TEXT = "#f6f1e8";
const MUTED = "#a8a096";

const tmpFontDir = fs.mkdtempSync(path.join(os.tmpdir(), "gold-fonts-"));

/** يفكّ ضغط خط woff2 إلى ttf لأن resvg يحتاج خطًا عاديًا. */
async function prepareFont(weight, subset = "arabic") {
  const woffPath = path.join(FONT_DIR, `ibm-plex-sans-arabic-${subset}-${weight}-normal.woff2`);
  const ttfPath = path.join(tmpFontDir, `plex-${subset}-${weight}.ttf`);
  const decompressed = await woff2.decompress(fs.readFileSync(woffPath));
  fs.writeFileSync(ttfPath, Buffer.from(decompressed));
  return ttfPath;
}

function render(svg, outFile, { width, fonts }) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans Arabic" },
    background: "rgba(0,0,0,0)",
  });
  const png = resvg.render().asPng();
  fs.writeFileSync(outFile, png);
  console.log(`  ${path.relative(ROOT, outFile)}  (${(png.length / 1024).toFixed(1)} KB)`);
}

const defs = `
  <defs>
    <radialGradient id="coin" cx="34%" cy="26%" r="78%">
      <stop offset="0%" stop-color="#f8e6a6"/>
      <stop offset="52%" stop-color="${GOLD}"/>
      <stop offset="100%" stop-color="#805619"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#79571a" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#79571a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="topline" x1="0" x2="1">
      <stop offset="0%" stop-color="transparent"/>
      <stop offset="22%" stop-color="#a37425"/>
      <stop offset="50%" stop-color="${GOLD_LIGHT}"/>
      <stop offset="78%" stop-color="#9d7127"/>
      <stop offset="100%" stop-color="transparent"/>
    </linearGradient>
    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${GOLD}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${GOLD}" stop-opacity="0.02"/>
    </linearGradient>
  </defs>`;

function iconSvg({ size, radius, discRatio, markSize }) {
  const c = size / 2;
  const disc = size * discRatio;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    ${defs}
    <rect width="${size}" height="${size}" rx="${radius}" fill="${BG}"/>
    <circle cx="${c}" cy="${c}" r="${disc * 1.22}" fill="url(#glow)"/>
    <circle cx="${c}" cy="${c}" r="${disc}" fill="url(#coin)" stroke="#c8993d" stroke-width="${size * 0.006}"/>
    <circle cx="${c}" cy="${c}" r="${disc * 0.86}" fill="none" stroke="${INK}" stroke-opacity="0.22" stroke-width="${size * 0.007}"/>
    <text x="${c}" y="${c + markSize * 0.36}" font-family="IBM Plex Sans Arabic" font-size="${markSize}" font-weight="700" fill="${INK}" text-anchor="middle" direction="rtl">ع</text>
  </svg>`;
}

function ogSvg() {
  const bars = [
    { x: 96, h: 108 },
    { x: 168, h: 168 },
    { x: 240, h: 132 },
    { x: 312, h: 214 },
    { x: 384, h: 268 },
  ]
    .map(bar => `<rect x="${bar.x}" y="${470 - bar.h}" width="46" height="${bar.h}" rx="8" fill="${GOLD}" fill-opacity="0.16"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    ${defs}
    <rect width="1200" height="630" fill="${BG}"/>
    <rect width="1200" height="3" fill="url(#topline)" opacity="0.85"/>
    <circle cx="1040" cy="120" r="330" fill="url(#glow)"/>

    <!-- لوحة السوق (يسار) -->
    <g>
      ${bars}
      <path d="M96 430 C170 400 190 356 250 372 S320 320 372 292 S440 246 508 208" fill="none" stroke="${GOLD_LIGHT}" stroke-width="5" stroke-linecap="round"/>
      <path d="M96 430 C170 400 190 356 250 372 S320 320 372 292 S440 246 508 208 L508 470 L96 470 Z" fill="url(#area)"/>
      <line x1="80" y1="470" x2="524" y2="470" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="2"/>
    </g>

    <!-- الشعار والاسم (يمين) -->
    <circle cx="1010" cy="196" r="86" fill="url(#coin)" stroke="#c8993d" stroke-width="3"/>
    <circle cx="1010" cy="196" r="72" fill="none" stroke="${INK}" stroke-opacity="0.22" stroke-width="2"/>
    <text x="1010" y="232" font-family="IBM Plex Sans Arabic" font-size="92" font-weight="700" fill="${INK}" text-anchor="middle" direction="rtl">ع</text>

    <text x="945" y="332" font-family="IBM Plex Sans Arabic" font-size="60" font-weight="700" fill="${TEXT}" text-anchor="middle" direction="rtl">عبدالله عباس</text>
    <text x="945" y="392" font-family="IBM Plex Sans Arabic" font-size="28" font-weight="400" fill="${MUTED}" text-anchor="middle" direction="rtl">أسعار الذهب والفضة والدولار في مصر</text>

    <g fill="none" stroke="${GOLD}" stroke-opacity="0.45">
      <rect x="745" y="428" width="180" height="46" rx="23"/>
      <rect x="935" y="428" width="180" height="46" rx="23"/>
    </g>
    <text x="835" y="459" font-family="IBM Plex Sans Arabic" font-size="22" fill="${GOLD_LIGHT}" text-anchor="middle" direction="rtl">سجل أسعار</text>
    <text x="1025" y="459" font-family="IBM Plex Sans Arabic" font-size="22" fill="${GOLD_LIGHT}" text-anchor="middle" direction="rtl">تنبيهات فورية</text>

    <text x="945" y="552" font-family="IBM Plex Sans Arabic" font-size="21" fill="${MUTED}" text-anchor="middle" direction="rtl">محدَّثة لحظيًا · أسعار استرشادية</text>
  </svg>`;
}

function manifest() {
  return {
    name: "عبدالله عباس | أسعار الذهب",
    short_name: "أسعار الذهب",
    description: "أسعار الذهب والفضة والدولار في مصر محدثة لحظيًا، مع سجل أسعار وتنبيهات.",
    lang: "ar",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: BG,
    theme_color: BG,
    categories: ["finance", "business"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

async function main() {
  console.log("\nتوليد أصول الهوية...");
  const fonts = [await prepareFont(700), await prepareFont(400)];

  render(iconSvg({ size: 512, radius: 112, discRatio: 0.36, markSize: 250 }), path.join(PUBLIC_DIR, "icon-512.png"), { width: 512, fonts });
  render(iconSvg({ size: 512, radius: 0, discRatio: 0.29, markSize: 205 }), path.join(PUBLIC_DIR, "icon-maskable-512.png"), { width: 512, fonts });
  render(iconSvg({ size: 192, radius: 42, discRatio: 0.36, markSize: 94 }), path.join(PUBLIC_DIR, "icon-192.png"), { width: 192, fonts });
  render(iconSvg({ size: 180, radius: 0, discRatio: 0.36, markSize: 88 }), path.join(PUBLIC_DIR, "apple-touch-icon.png"), { width: 180, fonts });
  render(ogSvg(), path.join(PUBLIC_DIR, "og-image.png"), { width: 1200, fonts });

  fs.writeFileSync(path.join(PUBLIC_DIR, "manifest.webmanifest"), JSON.stringify(manifest(), null, 2) + "\n", "utf8");
  console.log("  client/public/manifest.webmanifest");
  fs.rmSync(tmpFontDir, { recursive: true, force: true });
  console.log("تم.\n");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
