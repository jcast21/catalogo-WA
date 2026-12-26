// Genera iconos PWA placeholder (cuadrados color marca) sin dependencias externas.
// Uso: node scripts/generar-iconos.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

function crc32(buf) {
  let crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    let c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(tipo, datos) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(datos.length)
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(cuerpo))
  return Buffer.concat([len, cuerpo, crc])
}

function png(lado, rgb) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(lado, 0)
  ihdr.writeUInt32BE(lado, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  const fila = Buffer.alloc(1 + lado * 3)
  for (let x = 0; x < lado; x++) {
    fila[1 + x * 3] = rgb[0]
    fila[2 + x * 3] = rgb[1]
    fila[3 + x * 3] = rgb[2]
  }
  const raw = Buffer.concat(Array.from({ length: lado }, () => fila))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const destino = join(process.cwd(), 'public', 'icons')
mkdirSync(destino, { recursive: true })
const marca = [4, 120, 87]
writeFileSync(join(destino, 'pwa-192.png'), png(192, marca))
writeFileSync(join(destino, 'pwa-512.png'), png(512, marca))
console.log('Iconos placeholder generados en public/icons/')
