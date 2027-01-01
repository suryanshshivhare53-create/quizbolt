import { copyFileSync, mkdirSync, lstatSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { execFileSync } from 'node:child_process'

const runtimeFiles = [
  "server.js",
  "ai.js",
  "app.js",
  "sources.js",
  "teacher-tools.js",
  "classroom.js",
  "insights.js",
  "index.html",
  "style.css",
  "star.svg",
  "QRCode/index.js",
  "QRCode/LICENSE",
  "QRCode/QR8bitByte.js",
  "QRCode/QRBitBuffer.js",
  "QRCode/QRErrorCorrectLevel.js",
  "QRCode/QRMaskPattern.js",
  "QRCode/QRMath.js",
  "QRCode/QRMode.js",
  "QRCode/QRPolynomial.js",
  "QRCode/QRRSBlock.js",
  "QRCode/QRUtil.js",
  "pdf/LICENSE",
  "pdf/pdf.mjs",
  "pdf/pdf.worker.mjs"
]
for (const file of runtimeFiles) {
  if (!lstatSync(file).isFile()) throw new Error('Expected a regular runtime file: ' + file)
  if (file.endsWith('.js') || file.endsWith('.mjs')) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' })
  }
  const target = join('dist', file)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(file, target)
}
console.log('Built ' + runtimeFiles.length + ' runtime files in dist.')

