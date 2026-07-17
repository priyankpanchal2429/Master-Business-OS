'use client';

import React, { useRef, useEffect } from 'react';

export interface PackingItemData {
    companyName: string;
    partNumber: string;
    description: string;
    quantity: string | number;
    lotNumber: string;
    boxReference: string;
    qcStatus: string;
    packedBy: string;
}

interface PackingItemRendererProps {
    itemData: PackingItemData;
    fontScale?: number;
}

export const PackingItemRenderer: React.FC<PackingItemRendererProps> = ({ itemData, fontScale = 1 }) => {
    const descRef = useRef<HTMLDivElement>(null);

    // Auto-fit description text if needed
    useEffect(() => {
        if (!descRef.current) return;
        const fitText = () => {
            const container = descRef.current;
            if (!container) return;
            const content = container.firstChild as HTMLElement;
            if (!content) return;

            let size = 180;
            content.style.fontSize = `${size}%`;
            content.style.lineHeight = '1.15';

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
    }, [itemData.description, fontScale]);

    const isPassed = (itemData.qcStatus || 'PASSED').toUpperCase().includes('PASS');

    return (
        <div style={{
            width: '100%',
            height: '100%',
            background: 'white',
            border: '1.5pt solid black',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: '"Arial Black", "Arial", sans-serif',
            color: 'black',
            overflow: 'hidden',
            position: 'relative',
            padding: '10px'
        }}>
            {/* Top Header: Company & Box Ref */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '6px',
                borderBottom: '2.5px solid black',
                marginBottom: '6px'
            }}>
                <span style={{
                    fontSize: '0.8em',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                }}>
                    {itemData.companyName || 'RAJESH ENGINEERING'}
                </span>
                <span style={{
                    background: '#222',
                    color: 'white',
                    padding: '2px 6px',
                    fontSize: '0.6em',
                    fontWeight: 900,
                    textTransform: 'uppercase'
                }}>
                    {itemData.boxReference || 'BOX REF: #1'}
                </span>
            </div>

            {/* Part Code / Drawing Number Header */}
            <div style={{
                borderBottom: '1.5px solid black',
                paddingBottom: '6px',
                marginBottom: '6px'
            }}>
                <div style={{ fontSize: '0.55em', fontWeight: 900, color: '#555', textTransform: 'uppercase' }}>
                    PART / DRAWING NO:
                </div>
                <div style={{
                    fontSize: `${1.05 * fontScale}em`,
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    marginTop: '2px'
                }}>
                    {itemData.partNumber || 'PART-CODE-001'}
                </div>
            </div>

            {/* Item Description (Auto-Fit) */}
            <div style={{
                flex: 1,
                border: '1px solid black',
                padding: '6px',
                marginBottom: '6px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                overflow: 'hidden'
            }}>
                <div style={{ fontSize: '0.55em', fontWeight: 900, color: '#555', textTransform: 'uppercase', marginBottom: '2px' }}>
                    ITEM DESCRIPTION:
                </div>
                <div ref={descRef} style={{ flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        width: '100%',
                        wordBreak: 'break-word',
                        whiteSpace: 'pre-wrap'
                    }}>
                        {itemData.description || 'COMPLETE ITEM / PART DESCRIPTION GOES HERE'}
                    </div>
                </div>
            </div>

            {/* Quantity and Lot Number */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                marginBottom: '6px'
            }}>
                <div style={{
                    border: '1px solid black',
                    padding: '4px 6px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    background: '#f8f8f8'
                }}>
                    <span style={{ fontSize: '0.55em', fontWeight: 900, color: '#555', textTransform: 'uppercase' }}>
                        PACKED QTY:
                    </span>
                    <span style={{ fontSize: `${0.95 * fontScale}em`, fontWeight: 900, textTransform: 'uppercase', marginTop: '1px' }}>
                        {itemData.quantity ? `${itemData.quantity}` : '1 PCS'}
                    </span>
                </div>
                <div style={{
                    border: '1px solid black',
                    padding: '4px 6px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center'
                }}>
                    <span style={{ fontSize: '0.55em', fontWeight: 900, color: '#555', textTransform: 'uppercase' }}>
                        LOT / BATCH NO:
                    </span>
                    <span style={{ fontSize: `${0.85 * fontScale}em`, fontWeight: 900, textTransform: 'uppercase', marginTop: '1px' }}>
                        {itemData.lotNumber || 'N/A'}
                    </span>
                </div>
            </div>

            {/* QC Verification Footer */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '2px solid black',
                paddingTop: '6px',
                fontSize: '0.65em',
                fontWeight: 900
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ background: 'black', color: 'white', padding: '1.5px 5px', fontSize: '0.9em' }}>QC</span>
                    <span style={{ textTransform: 'uppercase' }}>{itemData.qcStatus || 'PASSED'}</span>
                    {isPassed && (
                        <svg style={{ width: '12px', height: '12px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                    )}
                </div>
                <div style={{ textTransform: 'uppercase', color: '#444' }}>
                    PACKED BY: {itemData.packedBy || 'QC-1'}
                </div>
            </div>
        </div>
    );
};
