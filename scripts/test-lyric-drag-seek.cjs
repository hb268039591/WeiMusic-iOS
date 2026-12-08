// 拖拽歌词调整播放进度：引导线所在行的定位回归测试。
// 运行：npm run test:lyric-drag-seek
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')

const load = (file) => {
  const absolute = path.resolve(root, file)
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText
  const exports = {}
  vm.runInNewContext(code, {
    exports,
    module: { exports },
    require: () => ({}),
    console,
  }, { filename: file })
  return exports
}

const { LyricScrollLayout, findLyricLineAtOffset } = load('src/utils/lyricScroll.ts')

const makeLines = (count, translatedFrom = count) => Array.from({ length: count }, (_, i) => ({
  time: i * 1000,
  text: `line ${i}`,
  extendedLyrics: i >= translatedFrom ? ['翻译'] : [],
}))

test('unmeasured lines cannot make the accumulated height NaN', () => {
  const layout = new LyricScrollLayout(54)
  layout.setSpaceHeight(100)
  layout.updateLineHeight(0, 50)
  layout.updateLineHeight(1, 50)
  // 激活行的高度只记入 activeLineHeights，不写入 lineHeights
  layout.updateLineHeight(2, 50, false, true)
  const offsets = layout.getLineOffsets(makeLines(5))
  assert.deepEqual(Array.from(offsets), [100, 150, 200, 250, 300])
  assert.ok(offsets.every(Number.isFinite))
})

test('unmeasured lines use the translation-aware average', () => {
  const layout = new LyricScrollLayout(54)
  layout.setSpaceHeight(0)
  layout.updateLineHeight(0, 50, false)
  layout.updateLineHeight(1, 100, true)
  const offsets = layout.getLineOffsets(makeLines(4, 2))
  assert.deepEqual(Array.from(offsets), [0, 50, 150, 250])
})

test('a missing middle line height does not resolve the guide to an earlier line', () => {
  // 旧实现累加到 undefined 会得到 NaN，`NaN < offset` 恒为 false，
  // 于是在第一处缺失行就结束查找，选中的行远比引导线靠前。
  const index = findLyricLineAtOffset({
    offset: 260,
    lineCount: 5,
    spaceHeight: 100,
    lineHeights: [50, undefined, 50],
  })
  assert.equal(index, 3)
})

test('the guide line resolves with the line offsets table', () => {
  const lineOffsets = [100, 150, 200, 250, 300]
  const query = (offset) => findLyricLineAtOffset({
    offset,
    lineCount: 5,
    spaceHeight: 100,
    lineHeights: [],
    lineOffsets,
  })
  assert.equal(query(0), 0)
  assert.equal(query(100), 0)
  assert.equal(query(249), 2)
  assert.equal(query(250), 3)
  assert.equal(query(1e6), 4)
})

test('a stale offsets table is clamped to the last lyric line', () => {
  assert.equal(findLyricLineAtOffset({
    offset: 1e6,
    lineCount: 5,
    spaceHeight: 100,
    lineHeights: [],
    lineOffsets: [100, 150],
  }), 1)
})

test('empty lyrics resolve to line 0 instead of an invalid index', () => {
  assert.equal(findLyricLineAtOffset({
    offset: 0,
    lineCount: 0,
    spaceHeight: 0,
    lineHeights: [],
  }), 0)
})
