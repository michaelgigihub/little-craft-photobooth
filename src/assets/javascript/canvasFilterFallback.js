/**
 * Canvas 2D CSS filter fallback for browsers without native `ctx.filter` support
 * (such as iOS Safari / WebKit). Parses standard CSS filter strings
 * (grayscale, sepia, saturate, hue-rotate, brightness, contrast) and applies
 * them via a single-pass color matrix on an offscreen canvas.
 */

let cachedSupport = null;

/**
 * Detect whether CanvasRenderingContext2D supports `ctx.filter`.
 */
export const isCanvasFilterSupported = () => {
  if (cachedSupport !== null) return cachedSupport;
  if (typeof document === "undefined") {
    cachedSupport = false;
    return false;
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  cachedSupport = Boolean(ctx && typeof ctx.filter === "string");
  return cachedSupport;
};

const multiplyMatrices = (a, b) => {
  const out = new Array(12).fill(0);
  for (let row = 0; row < 3; row++) {
    const r = row * 4;
    for (let col = 0; col < 3; col++) {
      out[r + col] =
        a[r] * b[col] + a[r + 1] * b[4 + col] + a[r + 2] * b[8 + col];
    }
    out[r + 3] =
      a[r] * b[3] + a[r + 1] * b[7] + a[r + 2] * b[11] + a[r + 3];
  }
  return out;
};

const parseAmount = (raw) => {
  const trimmed = raw.trim();
  if (trimmed.endsWith("%")) {
    return parseFloat(trimmed) / 100;
  }
  return parseFloat(trimmed);
};

const parseAngleDeg = (raw) => {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.endsWith("rad")) {
    return (parseFloat(trimmed) * 180) / Math.PI;
  }
  if (trimmed.endsWith("turn")) {
    return parseFloat(trimmed) * 360;
  }
  return parseFloat(trimmed);
};

const getFilterMatrix = (fn, arg) => {
  switch (fn) {
    case "grayscale": {
      const a = Math.min(1, Math.max(0, parseAmount(arg)));
      const inv = 1 - a;
      return [
        0.2126 + 0.7874 * inv,
        0.7152 - 0.7152 * inv,
        0.0722 - 0.0722 * inv,
        0,
        0.2126 - 0.2126 * inv,
        0.7152 + 0.2848 * inv,
        0.0722 - 0.0722 * inv,
        0,
        0.2126 - 0.2126 * inv,
        0.7152 - 0.7152 * inv,
        0.0722 + 0.9278 * inv,
        0,
      ];
    }
    case "sepia": {
      const a = Math.min(1, Math.max(0, parseAmount(arg)));
      const inv = 1 - a;
      return [
        0.393 + 0.607 * inv,
        0.769 - 0.769 * inv,
        0.189 - 0.189 * inv,
        0,
        0.349 - 0.349 * inv,
        0.686 + 0.314 * inv,
        0.168 - 0.168 * inv,
        0,
        0.272 - 0.272 * inv,
        0.534 - 0.534 * inv,
        0.131 + 0.869 * inv,
        0,
      ];
    }
    case "saturate": {
      const s = Math.max(0, parseAmount(arg));
      return [
        0.213 + 0.787 * s,
        0.715 - 0.715 * s,
        0.072 - 0.072 * s,
        0,
        0.213 - 0.213 * s,
        0.715 + 0.285 * s,
        0.072 - 0.072 * s,
        0,
        0.213 - 0.213 * s,
        0.715 - 0.715 * s,
        0.072 + 0.928 * s,
        0,
      ];
    }
    case "hue-rotate": {
      const rad = (parseAngleDeg(arg) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      return [
        0.213 + cos * 0.787 - sin * 0.213,
        0.715 - cos * 0.715 - sin * 0.715,
        0.072 - cos * 0.072 + sin * 0.928,
        0,
        0.213 - cos * 0.213 + sin * 0.143,
        0.715 + cos * 0.285 + sin * 0.14,
        0.072 - cos * 0.072 - sin * 0.283,
        0,
        0.213 - cos * 0.213 - sin * 0.787,
        0.715 - cos * 0.715 + sin * 0.715,
        0.072 + cos * 0.928 + sin * 0.072,
        0,
      ];
    }
    case "brightness": {
      const b = Math.max(0, parseAmount(arg));
      return [b, 0, 0, 0, 0, b, 0, 0, 0, 0, b, 0];
    }
    case "contrast": {
      const c = Math.max(0, parseAmount(arg));
      const offset = 127.5 * (1 - c);
      return [c, 0, 0, offset, 0, c, 0, offset, 0, 0, c, offset];
    }
    default:
      return null;
  }
};

/**
 * Returns an offscreen canvas containing `img` with `filterString` applied.
 */
export const applyCssFilterToImage = (img, filterString) => {
  if (!filterString || filterString === "none") return img;

  const regex = /([a-z-]+)\(([^)]+)\)/gi;
  let matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  let hasOp = false;
  let match;

  while ((match = regex.exec(filterString)) !== null) {
    const fn = match[1].toLowerCase();
    const m = getFilterMatrix(fn, match[2]);
    if (m) {
      matrix = multiplyMatrices(m, matrix);
      hasOp = true;
    }
  }

  if (!hasOp) return img;

  const offscreen = document.createElement("canvas");
  offscreen.width = img.width;
  offscreen.height = img.height;
  const offCtx = offscreen.getContext("2d");
  offCtx.drawImage(img, 0, 0);

  const imageData = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
  const data = imageData.data;

  const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11] = matrix;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    data[i] = m0 * r + m1 * g + m2 * b + m3;
    data[i + 1] = m4 * r + m5 * g + m6 * b + m7;
    data[i + 2] = m8 * r + m9 * g + m10 * b + m11;
  }

  offCtx.putImageData(imageData, 0, 0);
  return offscreen;
};
