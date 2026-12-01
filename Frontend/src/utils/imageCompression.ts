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
                if (cleanBackgroundColor) {
                    ctx.fillStyle = cleanBackgroundColor;
                    ctx.fillRect(0, 0, width, height);
                }
                ctx.drawImage(img, 0, 0, width, height);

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
 * Cleans any dark/black edge backdrop from an image Data URL into pure white.
 */
export const cleanDataUrlDarkBackground = (
    dataUrl: string,
    maxDimension = 800,
    quality = 0.85,
    backgroundColor = '#ffffff'
): Promise<string> => renderResizedDataUrl(dataUrl, maxDimension, quality, backgroundColor);
