'use client';

import React, { useRef, useEffect } from 'react';
import { getTodayIstDateIso } from '../../utils/dateUtils';

interface LabelData {
    companyName: string;
    mfgDate: string;
    customerName: string;
    plantName: string;
    location: string;
    partName: string;
    modelNumber: string;
}

interface LabelRendererProps {
    labelData: LabelData;
    fontScale?: number;
    showDate?: boolean;
}

export const LabelRenderer: React.FC<LabelRendererProps> = ({ labelData, fontScale = 1, showDate }) => {
    const partNameRef = useRef<HTMLDivElement>(null);
    const customerNameRef = useRef<HTMLDivElement>(null);
    const locationNameRef = useRef<HTMLDivElement>(null);

    // Auto-fit Customer Name and Location Name text to prevent wrap/overflow
    useEffect(() => {
        const fitText = (container: HTMLDivElement | null, startSize: number, minSize: number) => {
            if (!container) return;
            const content = container.firstChild as HTMLElement;
            if (!content) return;

            let size = startSize;
            content.style.fontSize = `${size}%`;

            const maxAllowedWidth = Math.max(0, container.clientWidth - 6);

            while (
                content.scrollWidth > maxAllowedWidth &&
                size > minSize
            ) {
                size -= 5;
                content.style.fontSize = `${size}%`;
            }

            content.style.fontSize = `${size}%`;
        };

        fitText(customerNameRef.current, 240, 80);
        fitText(locationNameRef.current, 160, 70);
    }, [labelData.customerName, labelData.plantName, labelData.location]);

    // Auto-fit Part Name text
    useEffect(() => {
        if (!partNameRef.current) return;

        const fitText = () => {
            const container = partNameRef.current;
            if (!container) return;
            const content = container.firstChild as HTMLElement;
            if (!content) return;

            // Start large
            let size = 340;
            content.style.fontSize = `${size}%`;
            content.style.lineHeight = '0.9';

            // Shrink to fit container
            while (
                (content.scrollWidth > container.clientWidth || content.scrollHeight > container.clientHeight) &&
                size > 20
            ) {
                size -= 5;
                content.style.fontSize = `${size}%`;
            }

            // Apply User Scale Multiplier
            const finalSize = Math.floor(size * fontScale);
            content.style.fontSize = `${finalSize}%`;
        };

        fitText();
    }, [labelData.partName, fontScale]);

    // Format date
    const formatDate = () => {
        const dateStr = labelData.mfgDate || getTodayIstDateIso();
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y ? y.slice(-2) : '24'}`;
    };

    return (
        <div style={{
            width: '100%',
            height: '100%',
            background: 'white',
            border: '1pt solid black',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: '"Arial Black", "Arial", sans-serif',
            color: 'black',
            overflow: 'hidden',
            position: 'relative',
            padding: '12px'
        }}>
            {/* Top Section: Company Name */}
            <div style={{
                textAlign: 'center',
                paddingBottom: '8px',
                borderBottom: '3px solid black',
                marginBottom: '8px'
            }}>
                <h1 style={{
                    margin: 0,
                    fontSize: '1em',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                }}>
                    {labelData.companyName || 'RAJESH ENGINEERING'}
                </h1>
            </div>

            {/* Customer / Project Info */}
            <div style={{
                borderBottom: '2px solid black',
                paddingBottom: '6px',
                marginBottom: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
                width: '100%',
                overflow: 'hidden'
            }}>
                <div ref={customerNameRef} style={{ width: '100%', minWidth: 0, textAlign: 'left', lineHeight: '1.1' }}>
                    <span style={{
                        fontWeight: 900,
                        color: 'black',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap'
                    }}>
                        {labelData.customerName || 'CUSTOMER NAME'}
                    </span>
                </div>
                <div ref={locationNameRef} style={{ width: '100%', minWidth: 0, textAlign: 'left', lineHeight: '1.1' }}>
                    <span style={{
                        fontWeight: 750,
                        color: '#444',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap'
                    }}>
                        {labelData.location || 'LOCATION'}
                    </span>
                </div>
            </div>

            {/* Main Content: Part Name */}
            <div style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                overflow: 'hidden'
            }} ref={partNameRef}>
                <div style={{
                    textAlign: 'center',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    width: '100%',
                    wordBreak: 'break-word'
                }}>
                    {labelData.partName || 'PART NAME'}
                </div>
            </div>

            {/* Bottom Section: Footer Info */}
            {showDate !== false && (
                <div style={{
                    borderTop: '3px solid black',
                    paddingTop: '8px',
                    marginTop: '8px',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'flex-end'
                }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <span style={{ fontSize: '0.5em', fontWeight: 700, color: '#333', textTransform: 'uppercase', marginBottom: 2 }}>Date</span>
                        <span style={{ fontSize: '0.8em', fontWeight: 700 }}>
                            {formatDate()}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
};
