/** Rejects empty/black provider frames without doing costly full-frame analysis. */
export function hasVisibleVideoContent(pixels: Uint8ClampedArray, minimumVisibleFraction = 0.04) {
  const pixelCount = Math.floor(pixels.length / 4);
  if (pixelCount === 0) return false;
  let visiblePixels = 0;

  for (let index = 0; index < pixelCount * 4; index += 4) {
    if (pixels[index + 3] < 8) continue;
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const peak = Math.max(red, green, blue);
    const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    if (peak >= 32 && luminance >= 18) visiblePixels += 1;
  }

  return visiblePixels / pixelCount >= minimumVisibleFraction;
}
