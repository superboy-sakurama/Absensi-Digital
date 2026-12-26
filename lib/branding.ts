export interface GeneratedPwaIcons {
  icon180: string;
  icon192: string;
  icon512: string;
  maskable512: string;
}

export interface GeneratedBrandingAssets {
  appLogo: string;
  pwaIcons: GeneratedPwaIcons;
}

export const BRANDING_UPDATED_EVENT = 'app-branding-updated';

export interface BrandingUpdateDetail {
  appName?: string;
  appLogo?: string;
  brandingVersion?: string;
}

export function computeShortName(appName?: string): string {
  const clean = (appName || '').trim();
  if (!clean) return 'Absensi';
  if (clean.length <= 12) return clean;
  const sliced = clean.slice(0, 12);
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace >= 4) {
    return sliced.slice(0, lastSpace).trim();
  }
  return sliced.trim();
}

export function emitBrandingUpdated(detail: BrandingUpdateDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<BrandingUpdateDetail>(BRANDING_UPDATED_EVENT, { detail }));
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  if (meta.getAttribute('content') !== content) {
    meta.setAttribute('content', content);
  }
}

function upsertLinkTag(rel: string, href: string, extra?: Record<string, string>): void {
  if (typeof document === 'undefined') return;
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', rel);
    document.head.appendChild(link);
  }
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (link!.getAttribute(k) !== v) {
        link!.setAttribute(k, v);
      }
    });
  }
  if (link.getAttribute('href') !== href) {
    link.setAttribute('href', href);
  }
}

export function syncDocumentBranding(options: BrandingUpdateDetail): void {
  if (typeof document === 'undefined') return;

  const cleanName = (options.appName || '').trim();
  if (cleanName) {
    if (document.title !== cleanName) {
      document.title = cleanName;
    }
    upsertMetaTag('name', 'apple-mobile-web-app-title', computeShortName(cleanName));
    upsertMetaTag('property', 'og:title', cleanName);
  }

  const versionQuery = options.brandingVersion
    ? `?v=${encodeURIComponent(options.brandingVersion)}`
    : '';

  const manifestHref = `/api/manifest.webmanifest${versionQuery}`;
  upsertLinkTag('manifest', manifestHref);

  const iconHref = `/api/app-icon?size=192${options.brandingVersion ? `&v=${encodeURIComponent(options.brandingVersion)}` : ''}`;
  upsertLinkTag('icon', iconHref, { type: 'image/png' });

  const appleIconHref = `/api/app-icon?size=180${options.brandingVersion ? `&v=${encodeURIComponent(options.brandingVersion)}` : ''}`;
  upsertLinkTag('apple-touch-icon', appleIconHref, { sizes: '180x180' });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar logo'));
    img.src = src;
  });
}

function sampleCornerBackground(img: HTMLImageElement): string {
  try {
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 16;
    sampleCanvas.height = 16;
    const sctx = sampleCanvas.getContext('2d');
    if (!sctx) return '#ffffff';
    sctx.drawImage(img, 0, 0, 16, 16);
    const data = sctx.getImageData(0, 0, 1, 1).data;
    if (data[3] < 200) return '#ffffff';
    const r = data[0].toString(16).padStart(2, '0');
    const g = data[1].toString(16).padStart(2, '0');
    const b = data[2].toString(16).padStart(2, '0');
    return `#${r}${g}${b}`;
  } catch {
    return '#ffffff';
  }
}

function renderProportionalLogo(img: HTMLImageElement, maxDim: number): string {
  let width = img.naturalWidth || img.width || maxDim;
  let height = img.naturalHeight || img.height || maxDim;

  if (width > height) {
    if (width > maxDim) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    }
  } else if (height > maxDim) {
    width = Math.round((width * maxDim) / height);
    height = maxDim;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const pngData = canvas.toDataURL('image/png');
  if (pngData.length <= 32000) return pngData;

  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = canvas.width;
  bgCanvas.height = canvas.height;
  const bgCtx = bgCanvas.getContext('2d');
  if (!bgCtx) return pngData;
  bgCtx.fillStyle = '#ffffff';
  bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
  bgCtx.drawImage(canvas, 0, 0);

  for (const q of [0.85, 0.78, 0.7, 0.62, 0.55]) {
    const jpegData = bgCanvas.toDataURL('image/jpeg', q);
    if (jpegData.length <= 32000) return jpegData;
  }
  return bgCanvas.toDataURL('image/jpeg', 0.5);
}

function renderSquareIcon(
  img: HTMLImageElement,
  size: number,
  paddingRatio: number,
  maxPngChars: number,
  maxJpegChars: number,
  opaqueBackgroundColor?: string
): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (opaqueBackgroundColor) {
    ctx.fillStyle = opaqueBackgroundColor;
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
  }

  const naturalW = img.naturalWidth || img.width || size;
  const naturalH = img.naturalHeight || img.height || size;
  const innerSize = Math.round(size * (1 - paddingRatio * 2));
  const scale = Math.min(innerSize / naturalW, innerSize / naturalH);
  const drawW = Math.round(naturalW * scale);
  const drawH = Math.round(naturalH * scale);
  const dx = Math.round((size - drawW) / 2);
  const dy = Math.round((size - drawH) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  const pngData = canvas.toDataURL('image/png');
  if (pngData.length <= maxPngChars) {
    return pngData;
  }

  // Fallback to JPEG on opaque background if PNG is too large for spreadsheet storage
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = size;
  bgCanvas.height = size;
  const bgCtx = bgCanvas.getContext('2d');
  if (!bgCtx) return pngData;

  bgCtx.fillStyle = opaqueBackgroundColor || '#ffffff';
  bgCtx.fillRect(0, 0, size, size);
  bgCtx.drawImage(canvas, 0, 0);

  for (const q of [0.85, 0.78, 0.7, 0.62, 0.55, 0.48]) {
    const jpegData = bgCanvas.toDataURL('image/jpeg', q);
    if (jpegData.length <= maxJpegChars) {
      return jpegData;
    }
  }
  return bgCanvas.toDataURL('image/jpeg', 0.45);
}

export async function generateBrandingAssetsFromImage(imgSrc: string): Promise<GeneratedBrandingAssets> {
  const img = await loadImage(imgSrc);
  const maskableBg = sampleCornerBackground(img);

  return {
    appLogo: renderProportionalLogo(img, 200),
    pwaIcons: {
      icon180: renderSquareIcon(img, 180, 0, 82000, 42000),
      icon192: renderSquareIcon(img, 192, 0, 82000, 42000),
      icon512: renderSquareIcon(img, 512, 0, 125000, 82000),
      maskable512: renderSquareIcon(img, 512, 0.12, 125000, 82000, maskableBg),
    },
  };
}
