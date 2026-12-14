import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

// Browser screenshots allow minor rasterization differences. PDF pages
// use a separate, exact pixel comparison.
export const visualDifferenceThreshold = 0.1;
export const maximumVisualDifferenceRatio = 0.0007;

export function compareScreenshotPixels(expected, actual, width, height) {
  const differentPixels = pixelmatch(expected, actual, null, width, height, {
    threshold: visualDifferenceThreshold,
    includeAA: false,
  });

  const allowedDifferentPixels = Math.floor(width * height * maximumVisualDifferenceRatio);
  if (differentPixels <= allowedDifferentPixels) {
    return { differentPixels, allowedDifferentPixels, diff: null };
  }

  const diff = new PNG({ width, height });
  pixelmatch(expected, actual, diff.data, width, height, {
    threshold: 0,
    includeAA: true,
  });

  return { differentPixels, allowedDifferentPixels, diff };
}
