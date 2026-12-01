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

    return new Promise((resolve) => {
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
                if (backgroundColor) {
                    ctx.fillStyle = backgroundColor;
                    ctx.fillRect(0, 0, width, height);
                }
                ctx.drawImage(img, 0, 0, width, height);

                const webpUrl = canvas.toDataURL('image/webp', quality);
                const compressedUrl = webpUrl.startsWith('data:image/webp')
                    ? webpUrl
                    : canvas.toDataURL('image/jpeg', quality);

                if (backgroundColor) {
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
};
