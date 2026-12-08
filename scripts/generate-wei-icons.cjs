const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require(process.env.WEI_SHARP_PATH || 'sharp')

const root = path.resolve(__dirname, '..')
async function main() {
  const source = path.join(root, 'doc/images/wei-music-icon.svg')
  const iconDir = path.join(root, 'ios/LxMusicMobile/Images.xcassets/AppIcon.appiconset')
  const contents = JSON.parse(await fs.readFile(path.join(iconDir, 'Contents.json'), 'utf8'))
  for (const icon of contents.images) {
    if (!icon.filename) continue
    const size = Math.round(Number(icon.size.split('x')[0]) * Number(icon.scale.replace('x', '')))
    await sharp(source, { density: 192 }).resize(size, size).flatten({ background: '#5A43FF' }).removeAlpha().png().toFile(path.join(iconDir, icon.filename))
  }
  await sharp(source, { density: 192 }).resize(512, 512).png().toFile(path.join(root, 'src/resources/images/wei-music-icon.png'))
  await sharp(source, { density: 192 }).resize(512, 512).png().toFile(path.join(root, 'doc/images/app-icon.png'))
}
main().catch(error => { console.error(error); process.exitCode = 1 })
