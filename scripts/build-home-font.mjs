// 首页用的宋体子集：从源字体里只取首页实际渲染出来的字，写成
// public/fonts/ 下的 woff2（给了 --dist 时同步拷进构建产物）。
// 国内访问不了 Google Fonts，所以必须自托管；整字库 25 MB，子集只有一两百 KB。
//   构建时自动跑：astro build && node scripts/build-home-font.mjs --dist dist
//   平时手跑：pnpm fonts（没有构建产物时按 src/ 下的全部文案取字，偏大但不会漏）
// 漏掉的字不会显示成方框，只会回退到系统宋体（Songti / SimSun）。
import { readFile, writeFile, mkdir, readdir, copyFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'public/fonts/noto-serif-sc-home.woff2');
const distIndex = process.argv.includes('--dist') ? join(root, process.argv[process.argv.indexOf('--dist') + 1], 'index.html') : null;
const TEXT_EXT = new Set(['.astro', '.ts', '.mts', '.mjs', '.css', '.md']);
// 常用中文标点与符号：文案小改时不必每次重跑。
const BASE = ' 、。，；：？！…—「」『』（）【】《》〈〉“”‘’·／～↑↓←→↗0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:;!?/()[]{}-_%+*=#@&\'"';
const LOCAL = ['C:/Windows/Fonts/NotoSerifSC-VF.ttf', '/usr/share/fonts/opentype/noto/NotoSerifSC-VF.ttf', '/usr/share/fonts/noto-cjk/NotoSerifSC-VF.otf'];
const REMOTE = [
  'https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf',
  'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf',
];

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, out);
    else if (TEXT_EXT.has(extname(entry.name))) out.push(path);
  }
  return out;
}

async function sourceFont() {
  const local = LOCAL.find((file) => existsSync(file));
  if (local) return { bytes: await readFile(local), from: local };
  let last;
  for (const url of REMOTE) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 1_000_000) throw new Error('文件过小，不是完整的字体');
      return { bytes, from: url };
    } catch (error) { last = error; }
  }
  throw new Error(`拿不到 Noto Serif SC 源字体：${last?.message}`);
}

let text;
let scope;
if (distIndex && existsSync(distIndex)) {
  text = (await readFile(distIndex, 'utf8')).replace(/<[^>]+>/g, ' ');
  scope = distIndex;
} else {
  const files = await walk(join(root, 'src'));
  const chars = new Set(BASE);
  for (const file of files) for (const ch of await readFile(file, 'utf8')) if (ch.codePointAt(0) > 0x7e) chars.add(ch);
  text = [...chars].join('');
  scope = `src/（${files.length} 个文件）`;
}
let font;
try {
  font = await sourceFont();
} catch (error) {
  // 构建环境拿不到源字体（比如网络抖动）时不让构建失败：沿用仓库里已有的子集。
  if (existsSync(OUT)) { console.log(`拿不到源字体（${error.message}），沿用已有的首页字体子集`); process.exit(0); }
  throw error;
}
const { bytes, from } = font;
const start = Date.now();
const woff = await subsetFont(bytes, BASE + text, { targetFormat: 'woff2' });
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, woff);
if (distIndex && existsSync(distIndex)) {
  await mkdir(join(dirname(distIndex), 'fonts'), { recursive: true });
  await copyFile(OUT, join(dirname(distIndex), 'fonts/noto-serif-sc-home.woff2'));
}
const unique = new Set([...(BASE + text)]);
console.log(`首页字体子集 ${(woff.length / 1024).toFixed(0)} KB，${[...unique].filter((ch) => ch.codePointAt(0) > 0x7e).length} 个汉字符号，取字范围：${scope}，源：${from}，${Date.now() - start}ms`);
