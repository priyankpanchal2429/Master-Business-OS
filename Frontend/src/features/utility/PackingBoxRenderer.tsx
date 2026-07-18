'use client';

import React, { useRef, useEffect } from 'react';

export interface PackingBoxData {
    companyName: string;
    consignee: string;
    poDcNumber: string;
    boxNumber: string;
    netWeight: string | number;
    grossWeight: string | number;
    fragile: boolean;
    keepDry: boolean;
    thisSideUp: boolean;
}

interface PackingBoxRendererProps {
    boxData: PackingBoxData;
    fontScale?: number;
}

// Clean SVG Checkboxes for industrial printing
const CheckedBox = () => (
    <svg style={{ width: '14px', height: '14px', flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="3">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
    </svg>
);

const UncheckedBox = () => (
    <svg style={{ width: '14px', height: '14px', flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
    </svg>
);

export const PackingBoxRenderer: React.FC<PackingBoxRendererProps> = ({ boxData, fontScale = 1 }) => {
    const consigneeRef = useRef<HTMLDivElement>(null);

    // Auto-fit Consignee text if needed
    useEffect(() => {
        if (!consigneeRef.current) return;
        const fitText = () => {
            const container = consigneeRef.current;
            if (!container) return;
            const content = container.firstChild as HTMLElement;
            if (!content) return;

            let size = 180;
            content.style.fontSize = `${size}%`;
            content.style.lineHeight = '1.2';

            while (
                (content.scrollWidth > container.clientWidth || content.scrollHeight > container.clientHeight) &&
                size > 70
            ) {
                size -= 5;
                content.style.fontSize = `${size}%`;
            }

            const finalSize = Math.floor(size * fontScale);
            content.style.fontSize = `${finalSize}%`;
        };
        fitText();
    }, [boxData.consignee, fontScale]);

    return (
        <div style={{
            width: '100%',
            height: '100%',
            background: 'white',
            border: '2pt solid black',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: '"Arial Black", "Arial", sans-serif',
            color: 'black',
            overflow: 'hidden',
            position: 'relative',
            padding: '12px'
        }}>
            {/* Top Header: Company & Title */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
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
                    {boxData.companyName || 'RAJESH ENGINEERING'}
                </h1>
                <span style={{
                    background: 'black',
                    color: 'white',
                    padding: '3px 8px',
                    fontSize: '0.65em',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    letterSpacing: '1px'
                }}>
                    DISPATCH LABEL
                </span>
            </div>

            {/* Consignee (To) Section */}
            <div style={{
                flex: 1,
                border: '1.5pt solid black',
                padding: '8px',
                marginBottom: '8px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                overflow: 'hidden'
            }}>
                <div style={{
                    fontSize: '0.6em',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    color: '#444',
                    marginBottom: '4px',
                    borderBottom: '1px solid black',
                    paddingBottom: '2px'
                }}>
                    CONSIGNEE (SHIP TO):
                </div>
                <div ref={consigneeRef} style={{ flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        width: '100%',
                        wordBreak: 'break-word',
                        whiteSpace: 'pre-wrap',
                        textAlign: 'center'
                    }}>
                        {boxData.consignee || 'CUSTOMER NAME & COMPLETE SHIPPING ADDRESS'}
                    </div>
                </div>
            </div>

            {/* Middle Grid: PO/DC No and Box Number */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
                marginBottom: '8px'
            }}>
                <div style={{
                    border: '1.5pt solid black',
                    padding: '6px 8px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center'
                }}>
                    <span style={{ fontSize: '0.55em', fontWeight: 900, color: '#555', textTransform: 'uppercase' }}>
                        PO / DC REF NO:
                    </span>
                    <span style={{ fontSize: `${0.85 * fontScale}em`, fontWeight: 900, textTransform: 'uppercase', marginTop: '2px' }}>
                        {boxData.poDcNumber || 'N/A'}
                    </span>
                </div>
                <div style={{
                    border: '1.5pt solid black',
                    padding: '6px 8px',
                    background: '#f8f8f8',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    textAlign: 'center'
                }}>
                    <span style={{ fontSize: '0.55em', fontWeight: 900, color: '#555', textTransform: 'uppercase' }}>
                        BOX / CARTON NO:
                    </span>
                    <span style={{ fontSize: `${1.1 * fontScale}em`, fontWeight: 900, textTransform: 'uppercase', marginTop: '2px' }}>
                        {boxData.boxNumber || 'BOX 1 OF 1'}
                    </span>
                </div>
            </div>

            {/* Weight Section & Handling Flags */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1.2fr 1.8fr',
                gap: '8px',
                borderTop: '2px solid black',
                paddingTop: '8px'
            }}>
                {/* Weight Blocks */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', justifyContent: 'center' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ccc', paddingBottom: '2px' }}>
                        <span style={{ fontSize: '0.65em', fontWeight: 900 }}>NET WT:</span>
                        <span style={{ fontSize: `${0.75 * fontScale}em`, fontWeight: 900 }}>
                            {boxData.netWeight ? `${boxData.netWeight} KG` : '-'}
                        </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '2px' }}>
                        <span style={{ fontSize: '0.65em', fontWeight: 900 }}>GROSS WT:</span>
                        <span style={{ fontSize: `${0.75 * fontScale}em`, fontWeight: 900 }}>
                            {boxData.grossWeight ? `${boxData.grossWeight} KG` : '-'}
                        </span>
                    </div>
                </div>

                {/* Handling Flags */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-around',
                    alignItems: 'center',
                    borderLeft: '1.5pt solid black',
                    paddingLeft: '8px',
                    gap: '6px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', opacity: boxData.fragile ? 1 : 0.35 }}>
                        {boxData.fragile ? <CheckedBox /> : <UncheckedBox />}
                        <span style={{ fontSize: '0.58em', fontWeight: 900, textTransform: 'uppercase' }}>FRAGILE</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', opacity: boxData.keepDry ? 1 : 0.35 }}>
                        {boxData.keepDry ? <CheckedBox /> : <UncheckedBox />}
                        <span style={{ fontSize: '0.58em', fontWeight: 900, textTransform: 'uppercase' }}>KEEP DRY</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', opacity: boxData.thisSideUp ? 1 : 0.35 }}>
                        {boxData.thisSideUp ? <CheckedBox /> : <UncheckedBox />}
                        <span style={{ fontSize: '0.58em', fontWeight: 900, textTransform: 'uppercase' }}>SIDE UP</span>
                    </div>
                </div>
            </div>
        </div>
    );
};
