// 当前钉住版本的可用性真源：由安装器在构建前写出（git 忽略）。本地开发
// 没有该文件时为 null——此时按全部策展工具生成，方便预览。
const modules = import.meta.glob<{ default: import('../scripts/tessera-tools.mjs').WebAvailability }>(
  './tessera-web-availability.json',
  { eager: true },
);
export const availability: import('../scripts/tessera-tools.mjs').WebAvailability | null =
  Object.values(modules)[0]?.default ?? null;
