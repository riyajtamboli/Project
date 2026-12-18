// Makes a large photo from a phone camera smaller before it is uploaded: at most 1600 pixels on its longest side,
// saved as a JPEG. Photos that are already small are sent as they are. Product photos stay sharp at this size,
// and the shop's storage and customers' data plans go much further.
const MAX_SIDE = 1600
const SMALL_ENOUGH = 400 * 1024

export async function shrinkPhoto(file) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  let image
  try {
    image = await createImageBitmap(file)
  } catch {
    return file // the server says whether it is a photo it can take
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  if (scale === 1 && file.size <= SMALL_ENOUGH) {
    image.close?.()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const g = canvas.getContext('2d')
  g.fillStyle = '#fff' // transparent parts of a PNG become white, as JPEG has no transparency
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close?.()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}
