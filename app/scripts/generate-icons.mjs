import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const srcDir = join(root, 'src', 'icon-source')
const outDir = join(root, 'public')
mkdirSync(outDir, { recursive: true })

const any = join(srcDir, 'icon-any.svg')
const maskable = join(srcDir, 'icon-maskable.svg')

async function render(input, output, size) {
  await sharp(input, { density: 384 }).resize(size, size).png().toFile(output)
  console.log('wrote', output)
}

await render(any, join(outDir, 'pwa-192.png'), 192)
await render(any, join(outDir, 'pwa-512.png'), 512)
await render(maskable, join(outDir, 'pwa-maskable-512.png'), 512)
await render(any, join(outDir, 'apple-touch-icon.png'), 180)
await render(any, join(outDir, 'favicon-32.png'), 32)
await render(any, join(outDir, 'favicon-16.png'), 16)

console.log('All icons generated.')
