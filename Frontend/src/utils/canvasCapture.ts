import html2canvas, { type Options as Html2CanvasOptions } from 'html2canvas-pro';

const DEFAULT_CAPTURE_OPTIONS: Partial<Html2CanvasOptions> = {
    backgroundColor: '#ffffff',
    scale: 2,
    useCORS: true,
    logging: false,
};

/**
 * Captures a DOM element into a canvas using html2canvas-pro (CSS Color 4 / Tailwind v4 compatible).
 */
export async function captureElementCanvas(
    element: HTMLElement,
    options?: Partial<Html2CanvasOptions>
): Promise<HTMLCanvasElement> {
    return html2canvas(element, {
        ...DEFAULT_CAPTURE_OPTIONS,
        ...options,
    });
}

/**
 * Renders a DOM element to a PNG image and downloads it with the given filename.
 */
export async function downloadElementAsPng(
    element: HTMLElement,
    filename: string,
    options?: Partial<Html2CanvasOptions>
): Promise<void> {
    const canvas = await captureElementCanvas(element, options);
    const link = document.createElement('a');
    link.download = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}
