// Draws the app icons: a mihrab arch with a crescent, over a kasavu gold band.
import sharp from "sharp";
const art = (scale) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#07402f"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M112 420V232c0-74 62-112 144-168 82 56 144 94 144 168v188z" fill="#f6ebcc"/>
    <path d="M148 420V240c0-54 48-84 108-128 60 44 108 74 108 128v180z" fill="#0b7a53"/>
    <path d="M296 186a62 62 0 1 0 12 92 52 52 0 1 1-12-92z" fill="#f6ebcc"/>
    <path d="m196 352 42 40 84-86" fill="none" stroke="#e7c873" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="92" y="420" width="328" height="18" fill="#c9962c"/><rect x="92" y="444" width="328" height="7" fill="#e7c873"/>
  </g>
</svg>`;
const out = (svg, size, name) => sharp(Buffer.from(svg), { density: 200 }).resize(size, size).png().toFile(`public/${name}`);
await out(art(1), 192, "icon-192.png");
await out(art(1), 512, "icon-512.png");
await out(art(0.78), 512, "icon-maskable.png");
await out(art(0.9), 180, "apple-icon.png");
await out(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="M16 88V42C16 26 30 18 48 6c18 12 32 20 32 36v46zm16-30 12 12 22-24" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/></svg>`, 96, "badge.png");
