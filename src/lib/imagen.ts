// Compresión a WebP <200 KB en el navegador antes de subir (requisito de PROYECTO.md).
// Sin librerías: createImageBitmap + canvas + toBlob con reducción de calidad progresiva.
export async function comprimirWebP(archivo: Blob, maxKB = 200, maxLado = 1200): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo)
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height))
  const ancho = Math.max(1, Math.round(bitmap.width * escala))
  const alto = Math.max(1, Math.round(bitmap.height * escala))
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Este navegador no permite procesar imágenes')
  }
  ctx.drawImage(bitmap, 0, 0, ancho, alto)
  bitmap.close()

  let calidad = 0.9
  let blob = await alBlob(canvas, calidad)
  while (blob.size > maxKB * 1024 && calidad > 0.1) {
    calidad = Math.max(0.1, calidad - 0.15)
    blob = await alBlob(canvas, calidad)
  }
  if (blob.size > maxKB * 1024) {
    throw new Error(`La imagen no pudo comprimirse por debajo de ${maxKB} KB`)
  }
  return blob
}

function alBlob(canvas: HTMLCanvasElement, calidad: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No se pudo generar la imagen WebP'))),
      'image/webp',
      calidad
    )
  })
}
