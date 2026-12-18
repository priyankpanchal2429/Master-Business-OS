import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeBoxProps {
    value: string;
    size?: number;
    alt?: string;
    className?: string;
}

/**
 * Generates and renders a crisp local QR code SVG without external network calls
 * so auth/setup URLs never leave the user's device.
 */
export const QrCodeBox: React.FC<QrCodeBoxProps> = ({
    value,
    size = 192,
    alt = 'QR Code',
    className = '',
}) => {
    const [dataUrl, setDataUrl] = useState<string>('');
    const [error, setError] = useState<boolean>(false);

    useEffect(() => {
        let cancelled = false;
        setError(false);

        if (!value.trim()) {
            setDataUrl('');
            return;
        }

        QRCode.toDataURL(value, {
            width: size * 2,
            margin: 1,
            color: {
                dark: '#0f172a',
                light: '#ffffff',
            },
            errorCorrectionLevel: 'M',
        })
            .then(url => {
                if (!cancelled) setDataUrl(url);
            })
            .catch(() => {
                if (!cancelled) setError(true);
            });

        return () => {
            cancelled = true;
        };
    }, [value, size]);

    if (error) {
        return (
            <div
                style={{ width: size, height: size }}
                className={`rounded-2xl border border-red-200 bg-red-50 text-red-600 text-xs font-semibold flex items-center justify-center p-4 text-center ${className}`}
            >
                Unable to render QR code
            </div>
        );
    }

    if (!dataUrl) {
        return (
            <div
                style={{ width: size, height: size }}
                className={`rounded-2xl bg-slate-100 animate-pulse ${className}`}
            />
        );
    }

    return (
        <div
            style={{ width: size, height: size }}
            className={`rounded-2xl bg-white p-3 border border-slate-200 shadow-2xs flex items-center justify-center ${className}`}
        >
            <img src={dataUrl} alt={alt} className="w-full h-full object-contain block" />
        </div>
    );
};
