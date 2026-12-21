// Optional artwork regeneration on a Windows workstation with 华文行楷 and 楷体.
// The game uses the finished signs, never the player's installed fonts.
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const signs = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    const c = canvas.getContext('2d')
    async function lettering(width, height, face, size) {
      const font = new FontFace(face, 'local("' + face + '")')
      await font.load()
      document.fonts.add(font)
      canvas.width = width
      canvas.height = height
      c.font = size + 'px ' + face
      c.lineJoin = 'round'
      return (text, pitch, gap, offset, color, weight) => {
        c.fillStyle = c.strokeStyle = color
        c.lineWidth = weight
        Array.from(text).forEach((ch, i) => {
          const m = c.measureText(ch)
          const x = width / 2 + (i - (text.length - 1) / 2) * pitch + (i < 4 ? -gap : gap)
          const left = x - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
          const baseline = height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 + offset
          c.strokeText(ch, left, baseline)
          c.fillText(ch, left, baseline)
        })
      }
    }
    const motto = await lettering(2560, 444, 'STXingkai', 275)
    motto('守正出新止于至善', 285, 52, 4, '#fff8e4', 4)
    motto('守正出新止于至善', 285, 52, -3, '#604230', 4)
    motto('守正出新止于至善', 285, 52, 0, '#251c16', 3)
    const stone = canvas.toDataURL('image/webp', .96)

    const plaque = await lettering(1280, 288, 'KaiTi', 207)
    c.fillStyle = '#bdaf9c'
    c.fillRect(0, 0, 1280, 288)
    c.lineWidth = 6
    c.strokeStyle = '#756c63'
    c.strokeRect(14, 14, 1252, 260)
    // Traditional right-to-left inscription, read 附屬中學校.
    plaque('校學中屬附', 233, 0, 3, '#e8d6bb', 7)
    plaque('校學中屬附', 233, 0, 0, '#19140f', 7)
    return { stone, gate: canvas.toDataURL('image/webp', .96) }
  })
  for (const [key, url] of Object.entries(signs)) {
    if (!url.startsWith('data:image/webp;base64,')) throw Error('WebP encoding failed')
    writeFileSync(new URL('../assets/' + key + '.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
}
