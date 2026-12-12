const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')

const root = path.resolve(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')

test('theme and platform settings are embedded under their requested parent pages', () => {
  const screens = read('src/screens/Home/Views/Setting/Main.tsx')
  const basic = read('src/screens/Home/Views/Setting/settings/Basic/index.tsx')
  const player = read('src/screens/Home/Views/Setting/settings/Player/index.tsx')
  assert.match(screens, /'basic',[\s\S]*'player'/)
  assert.doesNotMatch(screens, /'theme'|'platform'/)
  assert.match(basic, /<ThemeScreen\s*\/>/)
  assert.match(player, /<PlatformScreen\s*\/>/)
  assert.match(read('src/screens/Home/Views/Setting/settings/ThemeScreen.tsx'), /title=\{t\('setting_theme'\)\} collapsible/)
  assert.match(read('src/screens/Home/Views/Setting/settings/PlatformScreen.tsx'), /title=\{t\('setting_platform'\)\} collapsible/)
})

test('requested controls are hidden from Basic without removing their implementations', () => {
  const basic = read('src/screens/Home/Views/Setting/settings/Basic/index.tsx')
  for (const name of ['IsStartupAutoPlay', 'IsNewListUI', 'IsShowMyListSubMenu', 'LockLandscape', 'IsHomePageScroll', 'DrawerLayoutPosition']) {
    assert.doesNotMatch(basic, new RegExp(`import\\s+${name}\\b|<${name}\\b`))
    assert.ok(fs.existsSync(path.join(root, 'src/screens/Home/Views/Setting/settings/Basic', `${name}.tsx`)), `${name} implementation remains available`)
  }
})

test('release metadata consistently identifies v1.0.18 build 19', () => {
  const pkg = JSON.parse(read('package.json'))
  const lock = JSON.parse(read('package-lock.json'))
  const xcode = read('ios/LxMusicMobile.xcodeproj/project.pbxproj')
  assert.equal(pkg.version, '1.0.18')
  assert.equal(pkg.versionCode, 19)
  assert.equal(lock.version, pkg.version)
  assert.equal(lock.packages[''].version, pkg.version)
  assert.equal((xcode.match(/MARKETING_VERSION = 1\.0\.18;/g) || []).length, 2)
  assert.equal((xcode.match(/CURRENT_PROJECT_VERSION = 19;/g) || []).length, 2)
})
