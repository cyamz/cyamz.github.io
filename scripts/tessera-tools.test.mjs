// 落地页数据与可用性合并的单元测试：只为当前版本真正可用的工具生成页面、
// 只列可用操作；直达链接按真源里的 web.deeplink.open 决定是否出现。
import test from 'node:test';
import assert from 'node:assert/strict';
import { tesseraTools, availableTools, availableOperations, deepLink, deepLinkSupported, operationNames } from '../src/scripts/tessera-tools.mjs';

const availability = {
  tag: 'v0.2.3',
  plugins: {'tools.calculator': {state: 'available'}, 'tools.filehub': {state: 'available'}, 'tools.brainlab': {state: 'localCompanionRequired'}},
  operations: {'calc.evaluate': {state: 'available'}, 'file.hash': {state: 'available'}, 'file.info': {state: 'browserAdaptationPending'}},
  features: {'web.deeplink.open': {state: 'available'}},
};
const tool = (slug) => tesseraTools.find((t) => t.slug === slug);

test('slug 必须是插件 id 末段，且互不重复', () => {
  const slugs = tesseraTools.map((t) => t.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const t of tesseraTools) assert.equal(t.id.split('.').pop(), t.slug, t.id);
});

test('只为当前版本可用的工具生成页面', () => {
  assert.deepEqual(availableTools(tesseraTools, availability).map((t) => t.slug), ['calculator', 'filehub']);
  assert.equal(availableTools(tesseraTools, null).length, tesseraTools.length, '没有可用性文件（本地开发）时按全部生成');
});

test('操作清单只列当前版本可用的；每个操作都有中文名', () => {
  const hub = availableOperations(tool('filehub'), availability);
  assert.deepEqual(hub, ['file.hash']);
  for (const t of tesseraTools) for (const id of t.operations) assert.ok(operationNames[id], `缺中文名：${id}`);
});

test('直达链接格式与门控', () => {
  assert.equal(deepLink(tool('calculator')), '/tessera/app/#/tools/calculator');
  assert.equal(deepLink(tool('calculator'), 'q=7*8'), '/tessera/app/#/tools/calculator?q=7*8');
  assert.equal(deepLinkSupported(availability), true);
  assert.equal(deepLinkSupported({...availability, features: {}}), false);
  assert.equal(deepLinkSupported(null), true);
});
