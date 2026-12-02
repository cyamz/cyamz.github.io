// 站点地图：列出全部可索引页面。跳转页（/tessera/online/）是 noindex，不列。
import { tesseraTools, availableTools } from '../scripts/tessera-tools.mjs';
import { availability } from '../data/tessera-web-availability';

export function GET({ site }: { site: URL | undefined }) {
  const origin = site?.href ?? 'https://cyamz.top/';
  const paths = ['/', '/knowweft/', '/tessera/', '/tessera/tools/', ...availableTools(tesseraTools, availability).map((tool: { slug: string }) => `/tessera/tools/${tool.slug}/`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${new URL(path, origin).href}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
