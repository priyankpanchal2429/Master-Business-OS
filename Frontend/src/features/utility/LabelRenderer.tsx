'use client';

import React, { useRef, useEffect } from 'react';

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
}

export const LabelRenderer: React.FC<LabelRendererProps> = ({ labelData, fontScale = 1 }) => {
    const partNameRef = useRef<HTMLDivElement>(null);

    // Auto-fit Part Name text
    useEffect(() => {
        if (!partNameRef.current) return;

        const fitText = () => {
            const container = partNameRef.current;
            if (!container) return;
            const content = container.firstChild as HTMLElement;
            if (!content) return;

            // Start large
            let size = 300;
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
        const dateStr = labelData.mfgDate || new Date().toISOString().split('T')[0];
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
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                borderBottom: '2px solid black',
                paddingBottom: '8px',
                marginBottom: '8px'
            }}>
                <span style={{
                    fontSize: '1em',
                    fontWeight: 900,
                    color: 'black',
                    textTransform: 'uppercase',
                    textAlign: 'left'
                }}>
                    {labelData.customerName || 'CUSTOMER NAME'}
                </span>
                <span style={{
                    fontSize: '0.7em',
                    fontWeight: 700,
                    textAlign: 'right',
                    textTransform: 'uppercase'
                }}>
                    {labelData.plantName || labelData.location || 'PROJECT / LOCATION'}
                </span>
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
            <div style={{
                borderTop: '3px solid black',
                paddingTop: '8px',
                marginTop: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end'
            }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.5em', fontWeight: 700, color: '#333', textTransform: 'uppercase', marginBottom: 2 }}>Model Number</span>
                    <span style={{ fontSize: '0.8em', fontWeight: 700 }}>
                        {labelData.modelNumber || '-'}
                    </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                    <span style={{ fontSize: '0.5em', fontWeight: 700, color: '#333', textTransform: 'uppercase', marginBottom: 2 }}>Date</span>
                    <span style={{ fontSize: '0.8em', fontWeight: 700 }}>
                        {formatDate()}
                    </span>
                </div>
            </div>
        </div>
    );
};
