/**
 * Calculates target dimensions keeping aspect ratio without upscaling smaller images.
 */
export const fitImageDimensions = (
    width: number,
    height: number,
    maxDimension: number
): { width: number; height: number } => {
    if (width <= 0 || height <= 0 || maxDimension <= 0) {
        return { width: Math.max(0, width), height: Math.max(0, height) };
    }
    const largestSide = Math.max(width, height);
    if (largestSide <= maxDimension) {
        return { width, height };
    }
    const scale = maxDimension / largestSide;
    return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale))
    };
};

const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === 'string') {
                resolve(reader.result);
            } else {
                reject(new Error('Failed to read image file'));
            }
        };
        reader.onerror = () => reject(reader.error || new Error('Failed to read image file'));
        reader.readAsDataURL(file);
    });

/**
 * Compresses and resizes a user-selected image file to a lightweight WebP/JPEG Data URL
 * so inventory catalog payloads stay fast even with uploaded photos.
 */
export const compressImageFileToDataUrl = async (
    file: File,
    maxDimension = 800,
    quality = 0.8,
    backgroundColor?: string
): Promise<string> => {
    const rawDataUrl = await readFileAsDataUrl(file);

    // Preserve vector/animated formats or non-browser environments as-is
    if (
        typeof document === 'undefined' ||
        typeof Image === 'undefined' ||
        file.type === 'image/svg+xml' ||
        file.type === 'image/gif'
    ) {
        return rawDataUrl;
    }

    if (backgroundColor) {
        return cleanDataUrlDarkBackground(rawDataUrl, maxDimension, quality, backgroundColor);
    }

    return renderResizedDataUrl(rawDataUrl, maxDimension, quality);
};

/**
 * Flood-fills outer dark border pixels (studio black backgrounds) connected to the image edges
 * with pure white so machinery photos sit cleanly on white cards without dark rectangles.
 */
export function replaceDarkBorderWithWhite(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    threshold = 42
): Uint8ClampedArray {
    if (width <= 0 || height <= 0 || data.length < width * height * 4) {
        return data;
    }

    const total = width * height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isDarkBorderPixel = (pixelIndex: number): boolean => {
        const i = pixelIndex * 4;
        if (data[i + 3] < 20) return true;
        return data[i] <= threshold && data[i + 1] <= threshold && data[i + 2] <= threshold;
    };

    const enqueue = (pixelIndex: number) => {
        if (visited[pixelIndex]) return;
        if (!isDarkBorderPixel(pixelIndex)) return;
        visited[pixelIndex] = 1;
        queue[tail++] = pixelIndex;
    };

    for (let x = 0; x < width; x++) {
        enqueue(x);
        enqueue((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
        enqueue(y * width);
        enqueue(y * width + (width - 1));
    }

    while (head < tail) {
        const p = queue[head++];
        const offset = p * 4;
        data[offset] = 255;
        data[offset + 1] = 255;
        data[offset + 2] = 255;
        data[offset + 3] = 255;

        const x = p % width;
        const y = (p / width) | 0;
        if (x > 0) enqueue(p - 1);
        if (x + 1 < width) enqueue(p + 1);
        if (y > 0) enqueue(p - width);
        if (y + 1 < height) enqueue(p + width);
    }

    return data;
}

/**
 * Flood-fills edge-connected dark pixels (studio black backgrounds) to transparent alpha 0
 * with gentle feathering near the threshold so cutouts blend cleanly onto any card background.
 */
export function stripDarkBackgroundToTransparent(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    threshold = 56
): Uint8ClampedArray {
    if (width <= 0 || height <= 0 || data.length < width * height * 4) {
        return data;
    }

    const total = width * height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const getMaxChannel = (pixelIndex: number): number => {
        const i = pixelIndex * 4;
        if (data[i + 3] < 20) return 0;
        return Math.max(data[i], data[i + 1], data[i + 2]);
    };

    const enqueue = (pixelIndex: number) => {
        if (visited[pixelIndex]) return;
        if (getMaxChannel(pixelIndex) > threshold) return;
        visited[pixelIndex] = 1;
        queue[tail++] = pixelIndex;
    };

    for (let x = 0; x < width; x++) {
        enqueue(x);
        enqueue((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
        enqueue(y * width);
        enqueue(y * width + (width - 1));
    }

    while (head < tail) {
        const p = queue[head++];
        const offset = p * 4;
        const maxCh = Math.max(data[offset], data[offset + 1], data[offset + 2]);
        // Fade edge pixels cleanly near threshold instead of hard stair-stepping
        if (maxCh <= threshold - 16) {
            data[offset + 3] = 0;
        } else {
            const alphaRatio = (maxCh - (threshold - 16)) / 16;
            data[offset + 3] = Math.round(Math.max(0, Math.min(1, alphaRatio)) * 120);
        }

        const x = p % width;
        const y = (p / width) | 0;
        if (x > 0) enqueue(p - 1);
        if (x + 1 < width) enqueue(p + 1);
        if (y > 0) enqueue(p - width);
        if (y + 1 < height) enqueue(p + width);
    }

    return data;
}

/**
 * Returns the tight bounding box enclosing all non-transparent pixels in an RGBA buffer.
 */
export function getOpaqueBoundingBox(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    minAlpha = 24
): { x: number; y: number; width: number; height: number } | null {
    if (width <= 0 || height <= 0 || data.length < width * height * 4) {
        return null;
    }

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const alpha = data[(y * width + x) * 4 + 3];
            if (alpha >= minAlpha) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }

    if (maxX < minX || maxY < minY) {
        return null;
    }

    return {
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1
    };
}

const renderResizedDataUrl = (
    rawDataUrl: string,
    maxDimension: number,
    quality: number,
    cleanBackgroundColor?: string
): Promise<string> =>
    new Promise((resolve) => {
        if (typeof document === 'undefined' || typeof Image === 'undefined') {
            resolve(rawDataUrl);
            return;
        }
        const img = new Image();
        if (!rawDataUrl.startsWith('data:')) {
            img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
            try {
                const { width, height } = fitImageDimensions(
                    img.naturalWidth || img.width,
                    img.naturalHeight || img.height,
                    maxDimension
                );
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(rawDataUrl);
                    return;
                }
                const isTransparentTarget = cleanBackgroundColor === 'transparent';
                if (cleanBackgroundColor && !isTransparentTarget) {
                    ctx.fillStyle = cleanBackgroundColor;
                    ctx.fillRect(0, 0, width, height);
                }
                ctx.drawImage(img, 0, 0, width, height);

                if (isTransparentTarget) {
                    const imgData = ctx.getImageData(0, 0, width, height);
                    stripDarkBackgroundToTransparent(imgData.data, width, height);
                    ctx.putImageData(imgData, 0, 0);

                    const bbox = getOpaqueBoundingBox(imgData.data, width, height);
                    if (!bbox) {
                        resolve(rawDataUrl);
                        return;
                    }

                    // Crop tightly around subject with small 3% pad so machinery fills the showcase frame
                    const padX = Math.round(bbox.width * 0.03);
                    const padY = Math.round(bbox.height * 0.03);
                    const sx = Math.max(0, bbox.x - padX);
                    const sy = Math.max(0, bbox.y - padY);
                    const ex = Math.min(width, bbox.x + bbox.width + padX);
                    const ey = Math.min(height, bbox.y + bbox.height + padY);
                    const sw = Math.max(1, ex - sx);
                    const sh = Math.max(1, ey - sy);

                    const croppedCanvas = document.createElement('canvas');
                    croppedCanvas.width = sw;
                    croppedCanvas.height = sh;
                    const croppedCtx = croppedCanvas.getContext('2d');
                    if (croppedCtx) {
                        croppedCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
                        resolve(croppedCanvas.toDataURL('image/png'));
                        return;
                    }
                    resolve(canvas.toDataURL('image/png'));
                    return;
                }

                if (cleanBackgroundColor && cleanBackgroundColor.toLowerCase() === '#ffffff') {
                    const imgData = ctx.getImageData(0, 0, width, height);
                    replaceDarkBorderWithWhite(imgData.data, width, height);
                    ctx.putImageData(imgData, 0, 0);
                }

                const webpUrl = canvas.toDataURL('image/webp', quality);
                const compressedUrl = webpUrl.startsWith('data:image/webp')
                    ? webpUrl
                    : canvas.toDataURL('image/jpeg', quality);

                if (cleanBackgroundColor) {
                    resolve(compressedUrl);
                    return;
                }
                resolve(compressedUrl.length < rawDataUrl.length ? compressedUrl : rawDataUrl);
            } catch {
                resolve(rawDataUrl);
            }
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
    });

/**
 * Removes black edge backdrops to transparent PNG alpha 0 and trims excess empty margins.
 */
export const extractTransparentCutoutDataUrl = (
    dataUrl: string,
    maxDimension = 800
): Promise<string> => renderResizedDataUrl(dataUrl, maxDimension, 0.9, 'transparent');

/**
 * Cleans any dark/black edge backdrop from an image Data URL into pure white or transparent PNG.
 */
export const cleanDataUrlDarkBackground = (
    dataUrl: string,
    maxDimension = 800,
    quality = 0.85,
    backgroundColor = '#ffffff'
): Promise<string> => renderResizedDataUrl(dataUrl, maxDimension, quality, backgroundColor);
