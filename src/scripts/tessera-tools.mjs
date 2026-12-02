// Web 可用工具的落地页数据与可用性合并（纯数据与纯函数，Astro 页面与
// Node 测试共用）。
//
// 文案是官网仓的人工策展；「哪些工具、哪些操作在当前钉住的版本里真的
// 可用」以已安装 Web 包自带的能力真源（assets/assets/web_support.json）
// 为准——部署时由安装器写出 src/data/tessera-web-availability.json，
// 页面只为其中可用的工具生成，操作清单也只列可用的。直达链接相关文案
// 同样按真源里的 web.deeplink.open 决定是否出现（旧版本应用不认网址）。

/** 稳定入口：始终跳到清单指向的当前版本，保留查询参数与 hash。 */
export const tesseraAppUrl = '/tessera/app/';

/** @typedef {{ readonly id: string, readonly slug: string, readonly name: string, readonly english: string,
 *   readonly tagline: string, readonly description: string, readonly highlights: readonly string[],
 *   readonly operations: readonly string[], readonly keywords: readonly string[],
 *   readonly examples?: readonly { readonly label: string, readonly query: string }[] }} TesseraTool */

/** @type {readonly TesseraTool[]} */
export const tesseraTools = Object.freeze([
  {
    id: 'tools.calculator', slug: 'calculator', name: '计算器', english: 'Calculator',
    tagline: '输入算式，立刻得到结果。',
    description: '科学计算器在浏览器里直接运行：四则运算、括号、常用函数与常量，求值结果与历史记录保存在当前浏览器，刷新后仍在。不需要安装任何东西。',
    highlights: ['算式求值：四则、括号、乘方与常用函数', '历史记录保存在浏览器本地，刷新后保留', '收藏与设置留在浏览器里，不上传'],
    operations: ['calc.evaluate'], keywords: ['在线计算器', '科学计算器', '表达式求值', 'calculator online'],
    examples: [{ label: '算 7 × 8', query: 'q=7*8' }, { label: '算 12 的 3.5 倍', query: 'q=12*3.5' }],
  },
  {
    id: 'tools.unitconv', slug: 'unitconv', name: '单位换算', english: 'Unit Converter',
    tagline: '长度、重量、温度到数据大小，一处换算。',
    description: '覆盖长度、重量、温度、面积、体积、速度、时间、角度、压强、力、扭矩、能量、功率、密度、油耗、数据大小与传输速率等类别，另有鞋码等生活度量和螺纹、钻石查表。换算在浏览器里完成，收藏的单位组合会记住。',
    highlights: ['18 类常用单位互相换算', '生活度量与螺纹、钻石查表', '收藏的单位组合保存在浏览器本地'],
    operations: [], keywords: ['单位换算', '长度换算', '温度换算', 'unit converter'],
  },
  {
    id: 'tools.worldclock', slug: 'worldclock', name: '时间工具', english: 'World Clock',
    tagline: '多城世界时钟与日历。',
    description: '同时查看多个城市的时间，浏览日历与农历月份；常用城市与显示偏好保存在浏览器本地。页内计时与番茄钟照常使用（到点的系统通知在浏览器中不可用）。',
    highlights: ['多城市世界时钟', '日历与农历月视图', '城市与偏好刷新后保留'],
    operations: [], keywords: ['世界时钟', '时区', '农历', 'world clock'],
  },
  {
    id: 'tools.health', slug: 'health', name: '健康计算', english: 'Health',
    tagline: '常用健康指标一卡一算。',
    description: '把身体档案和常用的健康计算整理成一张张卡片，填一次基础信息，各卡片按需取用。记录保存在当前浏览器，不上传。',
    highlights: ['健康计算卡片：一卡一项', '身体档案一次填写、多卡共用', '记录保存在浏览器本地'],
    operations: [], keywords: ['健康计算', '健康指标', '身体档案', 'health calculator'],
  },
  {
    id: 'tools.psychtest', slug: 'psychtest', name: '心理测评', english: 'Psychological Tests',
    tagline: '标准化量表，自己安静地做一遍。',
    description: '收录 PHQ-9、GAD-7、WHO-5、DASS-21、PSS-10 等常用量表，作答进度与历史结果保存在当前浏览器。结果仅供自我了解，不构成诊断。',
    highlights: ['PHQ-9、GAD-7、WHO-5 等常用量表', '作答进度与结果历史本地保存', '仅供自我了解，不是诊断'],
    operations: [], keywords: ['心理测评', 'PHQ-9', 'GAD-7', '量表'],
  },
  {
    id: 'tools.brainlab', slug: 'brainlab', name: '脑力训练', english: 'Brain Lab',
    tagline: '反应、记忆、专注，几分钟一轮。',
    description: '按类别组织的脑力训练小游戏，例如反应速度测试；成绩记录在当前浏览器，可以反复挑战。',
    highlights: ['反应、记忆、专注等多类训练', '成绩保存在浏览器本地', '几分钟一轮，随时来一局'],
    operations: [], keywords: ['脑力训练', '反应速度', '记忆训练', 'brain training'],
  },
  {
    id: 'tools.lab', slug: 'lab', name: '开发工具箱', english: 'Developer Toolbox',
    tagline: 'JSON、编码、正则、文本处理，一站搞定。',
    description: '数据、文本、Markdown 与生成四个工作台合成一个工具箱：JSON 格式化与校验、各种编码互转、正则匹配替换、文本 Diff 与批量处理、JWT 解码、字符集检测等数十项操作，全部在浏览器里完成。',
    highlights: ['JSON：格式化、压缩、校验、对比、互转 YAML / XML / CSV、生成与校验 Schema', '编码：Base64、URL、HTML 实体、Unicode、十六进制、进制转换', '文本：正则匹配替换、Diff、去重排序统计、命名风格转换、内容提取、脱敏', 'JWT 解码、字符集检测、HTML / CSS / JS 格式化'],
    operations: ['data.json.format', 'data.json.minify', 'data.json.validate', 'data.json.diff', 'data.yaml.to.json', 'data.json.to.yaml', 'data.xml.to.json', 'data.csv.to.json', 'data.base64.encode', 'data.url.encode', 'data.html.encode', 'data.unicode.escape', 'data.hex.encode', 'data.radix.convert', 'data.encoding.detect', 'data.jwt.decode', 'text.regex.match', 'text.regex.replace', 'text.diff', 'text.deduplicate', 'text.sort', 'text.stats', 'text.case.convert', 'text.extract', 'text.mask.sensitive'],
    keywords: ['JSON 格式化', 'Base64', 'URL 编码', '正则', '文本 diff', 'JWT 解码', 'json formatter'],
  },
  {
    id: 'tools.filehub', slug: 'filehub', name: '文件中心', english: 'Files',
    tagline: '导入文件，查看、摘要、提取正文。',
    description: '在浏览器里导入文件即可只读查看文本、Markdown、JSON、CSV、图片等格式；可计算文件的 MD5 / SHA 摘要、检测并去除 BOM、转换字符集，以及从 docx、xlsx 中提取正文和数据。文件只在当前浏览器里处理。',
    highlights: ['导入即看：文本、Markdown、JSON、CSV、图片等', '文件摘要：MD5、SHA-1、SHA-256、SHA-512', 'BOM 检测与去除、字符集转换、docx / xlsx 正文提取'],
    operations: ['file.hash', 'file.bom.detect', 'file.bom.remove', 'file.encoding.convert', 'file.info', 'file.docx.text.extract', 'file.xlsx.data.extract'],
    keywords: ['文件摘要', 'MD5', 'SHA256', 'BOM', 'docx 提取', 'file hash'],
  },
  {
    id: 'tools.network', slug: 'network', name: '网络工具', english: 'Network Tools',
    tagline: '发一个请求，解析一个网址。',
    description: '在页面内发起 HTTP 请求并查看状态、响应头、耗时与响应体摘要，或把一个网址拆成协议、主机、端口、路径与查询参数。请求由浏览器发出，受目标站点的跨域策略限制；依赖本机网络栈的功能（DNS、ping、路由跟踪等）只在桌面版提供。',
    highlights: ['HTTP 请求：方法、网址、请求头，查看状态与响应', 'URL 解析：协议、主机、端口、路径、查询参数', '浏览器内完成，不需要安装'],
    operations: ['net.http.request', 'net.url.parse'], keywords: ['HTTP 请求', 'URL 解析', 'http client', 'url parser'],
  },
]);

/** @typedef {{ tag: string, plugins: Record<string, {state: string}>, operations: Record<string, {state: string}>, features?: Record<string, {state: string}> }} WebAvailability */

const isAvailable = (entry) => entry?.state === 'available';

/** 当前钉住版本里真正可用的工具（按策展顺序）。 */
export function availableTools(tools, availability) {
  if (!availability) return [...tools];
  return tools.filter((tool) => isAvailable(availability.plugins[tool.id]));
}

/** 工具页声称可用的操作里，当前版本真正可用的那些。 */
export function availableOperations(tool, availability) {
  if (!availability) return [...tool.operations];
  return tool.operations.filter((id) => isAvailable(availability.operations[id]));
}

/** 当前版本是否支持直达链接（读网址 hash 打开工具）。 */
export function deepLinkSupported(availability) {
  return !availability || isAvailable((availability.features || {})['web.deeplink.open']);
}

/** 直达链接：稳定入口 + hash 路由；[query] 形如 `q=7*8`。 */
export function deepLink(tool, query = '') {
  return `${tesseraAppUrl}#/tools/${tool.slug}${query ? `?${query}` : ''}`;
}

/** 操作的中文短名（与插件清单一致；只覆盖落地页列出的操作）。 */
export const operationNames = Object.freeze({
  'calc.evaluate': '算式求值',
  'data.json.format': 'JSON 格式化', 'data.json.minify': 'JSON 压缩', 'data.json.validate': 'JSON 校验', 'data.json.diff': 'JSON 对比',
  'data.yaml.to.json': 'YAML 转 JSON', 'data.json.to.yaml': 'JSON 转 YAML', 'data.xml.to.json': 'XML 转 JSON', 'data.csv.to.json': 'CSV 转 JSON',
  'data.base64.encode': 'Base64 编码', 'data.url.encode': 'URL 编码', 'data.html.encode': 'HTML 实体编码', 'data.unicode.escape': 'Unicode 转义',
  'data.hex.encode': '十六进制编码', 'data.radix.convert': '进制转换', 'data.encoding.detect': '字符集检测', 'data.jwt.decode': 'JWT 解码',
  'text.regex.match': '正则匹配', 'text.regex.replace': '正则替换', 'text.diff': '文本 Diff', 'text.deduplicate': '行去重', 'text.sort': '行排序',
  'text.stats': '文本统计', 'text.case.convert': '命名风格转换', 'text.extract': '内容提取', 'text.mask.sensitive': '敏感信息脱敏',
  'file.hash': '文件摘要', 'file.bom.detect': 'BOM 检测', 'file.bom.remove': '去除 BOM', 'file.encoding.convert': '字符集转换', 'file.info': '文件信息',
  'file.docx.text.extract': 'docx 正文提取', 'file.xlsx.data.extract': 'xlsx 数据提取',
  'net.http.request': 'HTTP 请求', 'net.url.parse': 'URL 解析',
});
