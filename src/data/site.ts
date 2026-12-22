/** 首页目录的唯一数据源。加一个子页面 = 在对应分类里加一条。
 *  只写名称和事实说明，不写标语；没有可访问页面就不要写 href。 */

export interface Action {
  label: string;
  href: string;
  /** 站外地址（GitHub 等）：新标签打开。 */
  external?: boolean;
  /** 一个条目的主要动作，渲染成实心按钮。 */
  primary?: boolean;
}

export interface Entry {
  name: string;
  /** 中文名，跟在名称后面，如「知织」。 */
  cn?: string;
  /** 一句事实说明。 */
  desc?: string;
  /** 站内路径以 / 开头；站外写完整地址。 */
  href?: string;
  /** 右端「在哪里」一栏的文字。不写时站内显示路径、站外显示域名。 */
  where?: string;
  /** 还没有公开页面时的状态，如「开发中」。 */
  status?: string;
  /** 软件条目的平台，如「Windows、网页版」。 */
  platform?: string;
  /** 名称后面的小字补充，如合集的「30 个技能页」。 */
  meta?: string[];
  /** 行下方的入口。 */
  actions?: Action[];
  /** 合集下面的子条目，缩进显示；条目多时只放合集入口，不必逐条列。 */
  children?: Entry[];
}

export interface Category {
  /** 页面内锚点 id。 */
  id: string;
  title: string;
  /** 分类下的一句说明。 */
  note?: string;
  /** tessera-web：条目在构建时由当前钉住的 Tessera 网页版包生成，不手写。 */
  source?: 'tessera-web';
  entries: Entry[];
}

export const identity = {
  name: 'CY',
  site: 'cyamz.top',
  role: '独立开发者',
  intro: '做知识表达和日常工具方向的软件，在 GitHub 上公开发布。',
  github: 'https://github.com/cyamz',
};

const releases = (repo: string) => `https://github.com/cyamz/${repo}/releases/latest`;

export const categories: Category[] = [
  {
    id: 'software',
    title: '软件',
    entries: [
      {
        name: 'KnowWeft',
        cn: '知织',
        desc: '把知识树、场景与时间线放进同一个工作台，制作可编辑的视频和课件，支持原生 PPTX 导入导出。',
        href: '/knowweft/',
        platform: 'Windows、Linux',
        actions: [
          { label: '下载', href: releases('KnowWeft'), external: true, primary: true },
          { label: '介绍页', href: '/knowweft/' },
        ],
      },
      {
        name: 'Tessera',
        cn: '千机',
        desc: '计算器、单位换算、截图、文件与图片等工具以插件装载的桌面工具箱，日常数据保存在本机。',
        href: '/tessera/',
        platform: 'Windows、网页版',
        actions: [
          { label: '打开网页版', href: '/tessera/app/', primary: true },
          { label: '介绍页', href: '/tessera/' },
          { label: '下载', href: releases('Tessera'), external: true },
        ],
      },
    ],
  },
  {
    id: 'web-tools',
    title: '在线工具',
    source: 'tessera-web',
    entries: [],
  },
  {
    id: 'skills',
    title: '技能',
    note: 'Agent Skills 的介绍页，以及做这类页面的工具。',
    entries: [
      {
        name: 'PaintSkills',
        where: 'GitHub',
        href: 'https://github.com/cyamz/PaintSkills',
        desc: '把 SKILL.md 编译成五页交互说明书和能力卡片的零依赖工具。',
      },
      {
        name: 'design-skills',
        cn: '设计审美技能图谱',
        where: 'GitHub',
        href: 'https://github.com/cyamz/design-skills',
        desc: '30 个设计技能各有一页交互说明书，按审美维度分成 11 组。',
      },
    ],
  },
  {
    id: 'in-progress',
    title: '进行中',
    entries: [
      { name: 'self_review', status: '开发中', desc: '个人复盘与立体资料库，数据留在本地。' },
      { name: 'Creator', status: '开发中', desc: 'AI 创作工作台，从灵感到世界观。' },
    ],
  },
];
