'use client';

import React, { useRef, useEffect } from 'react';

// Single part entry for multi-part support
export interface BoxPartItem {
    name: string;
    qty: string;
    imageUrl?: string;
}

export interface PackingBoxData {
    // Header
    companyName: string;
    companyAddress?: string;
    companyPhone?: string;

    // Ship To
    shipTo1: string;
    shipTo2?: string;

    // Box numbering
    boxNumber: string;
    totalItems?: number;

    // Contents — multi-part list (primary)
    partItems?: BoxPartItem[];

    // Legacy single-part fields (kept for backward compat with saved batches)
    machineName?: string;
    modelNumber?: string;
    partContents?: string;
    partQty?: string | number;
    partImageUrl?: string;

    // Weight
    netWeight: string | number;
    grossWeight: string | number;
}

interface PackingBoxRendererProps {
    boxData: PackingBoxData;
    /** fontScale ONLY affects the part name / parts list text size. All other elements are fixed. */
    fontScale?: number;
}

export const PackingBoxRenderer: React.FC<PackingBoxRendererProps> = ({ boxData, fontScale = 1 }) => {
    const shipToRef = useRef<HTMLDivElement>(null);

    // Auto-fit Ship To text
    useEffect(() => {
        if (!shipToRef.current) return;
        const container = shipToRef.current;
        const content = container.firstChild as HTMLElement;
        if (!content) return;

        let size = 160;
        content.style.fontSize = `${size}%`;

        while (
            (content.scrollWidth > container.clientWidth || content.scrollHeight > container.clientHeight) &&
            size > 60
        ) {
            size -= 5;
            content.style.fontSize = `${size}%`;
        }
    }, [boxData.shipTo1, boxData.shipTo2, fontScale]);

    /**
     * Part Scale helper — the ONLY place fontScale is applied.
     * All other sections use hardcoded em values.
     */
    const ps = (baseEm: number) => `${baseEm * fontScale}em`;

    const renderImages = () => {
        const partImages = (boxData.partItems || [])
            .map(p => p.imageUrl)
            .filter(Boolean) as string[];
        
        let allImages = partImages.length > 0 ? partImages : (boxData.partImageUrl ? [boxData.partImageUrl] : []);
        allImages = Array.from(new Set(allImages)); // Remove duplicates

        if (allImages.length === 0) {
            return (
                <svg style={{ width: '38px', height: '38px', opacity: 0.18 }} viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
                    <polyline strokeWidth="1.5" points="3.27 6.96 12 12.01 20.73 6.96" />
                    <line x1="12" y1="22.08" x2="12" y2="12" strokeWidth="1.5" />
                </svg>
            );
        }

        return allImages.slice(0, 3).map((url, idx) => (
            <div key={idx} style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img
                    src={url}
                    alt={`Part ${idx+1}`}
                    style={{
                        maxWidth: '100%',
                        maxHeight: '100%',
                        objectFit: 'contain'
                    }}
                />
            </div>
        ));
    };

    // Use partItems if provided and non-empty, else fall back to legacy partContents
    const partItems = boxData.partItems && boxData.partItems.length > 0
        ? boxData.partItems
        : null;

    return (
        <div style={{
            width: '100%',
            height: '100%',
            background: 'white',
            border: '2.5pt solid black',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            fontFamily: '"Arial Black", "Arial", sans-serif',
            color: 'black',
            overflow: 'hidden',
            position: 'relative',
        }}>

            {/* ── TOP HEADER: Company Name + Address + Phone ── */}
            <div style={{
                background: 'black',
                color: 'white',
                padding: '6px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexShrink: 0
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', flex: 1, overflow: 'hidden' }}>
                    {/* Company name — FIXED size, not scaled */}
                    <div style={{
                        fontSize: '0.90em',
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        lineHeight: 1.1,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                    }}>
                        {boxData.companyName || 'RAJESH ENGINEERING'}
                    </div>
                    {/* Address + Phone — FIXED size */}
                    {(boxData.companyAddress || boxData.companyPhone) && (
                        <div style={{
                            fontSize: '0.48em',
                            fontWeight: 700,
                            opacity: 0.85,
                            lineHeight: 1.3,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
                            {boxData.companyAddress && <span>{boxData.companyAddress}</span>}
                            {boxData.companyAddress && boxData.companyPhone && <span>&nbsp;&nbsp;|&nbsp;&nbsp;</span>}
                            {boxData.companyPhone && <span>{boxData.companyPhone}</span>}
                        </div>
                    )}
                </div>
                {/* Badge — FIXED size */}
                <div style={{
                    border: '1.5px solid white',
                    padding: '2px 7px',
                    fontSize: '0.50em',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                }}>
                    DISPATCH LABEL
                </div>
            </div>

            {/* ── CONSIGNEE / SHIP TO ── */}
            <div style={{
                borderBottom: '2pt solid black',
                display: 'flex',
                flexDirection: 'column',
                flexShrink: 0
            }}>
                {/* Section label — FIXED size */}
                <div style={{
                    background: '#efefef',
                    borderBottom: '1pt solid black',
                    padding: '2px 10px',
                    fontSize: '0.50em',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    color: '#333'
                }}>
                    CONSIGNEE (SHIP TO):
                </div>
                {/* Ship To content — auto-fit */}
                <div ref={shipToRef} style={{
                    padding: '5px 10px 7px',
                    minHeight: '38px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center'
                }}>
                    <div style={{
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        wordBreak: 'break-word',
                        lineHeight: 1.2
                    }}>
                        {boxData.shipTo1 || 'CUSTOMER NAME & SHIPPING ADDRESS'}
                    </div>
                    {boxData.shipTo2 && (
                        <div style={{
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            wordBreak: 'break-word',
                            marginTop: '2px',
                            opacity: 0.8,
                            lineHeight: 1.2
                        }}>
                            {boxData.shipTo2}
                        </div>
                    )}
                </div>
            </div>

            {/* ── CONTENTS: Machine → Model → Parts List ── */}
            <div style={{
                flex: 1,
                borderBottom: '2pt solid black',
                display: 'flex',
                overflow: 'hidden'
            }}>
                {/* Left: Part image(s) */}
                <div style={{
                    width: '88px',
                    flexShrink: 0,
                    borderRight: '1.5pt solid black',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#f9f9f9',
                    padding: '6px',
                    gap: '4px'
                }}>
                    {renderImages()}
                </div>

                {/* Right: Hierarchy + Parts content */}
                <div style={{
                    flex: 1,
                    padding: '6px 10px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: '2px',
                    overflow: 'hidden'
                }}>
                    {/* Machine — FIXED size */}
                    {boxData.machineName && (
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                            <span style={{
                                fontSize: '0.44em',
                                fontWeight: 900,
                                color: '#666',
                                textTransform: 'uppercase',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                            }}>MACHINE:</span>
                            <span style={{
                                fontSize: '0.68em',
                                fontWeight: 900,
                                textTransform: 'uppercase',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                            }}>{boxData.machineName}</span>
                        </div>
                    )}

                    {/* Model — FIXED size */}
                    {boxData.modelNumber && (
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                            <span style={{
                                fontSize: '0.44em',
                                fontWeight: 900,
                                color: '#666',
                                textTransform: 'uppercase',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                            }}>MODEL:</span>
                            <span style={{
                                fontSize: '0.72em',
                                fontWeight: 900,
                                textTransform: 'uppercase',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                            }}>{boxData.modelNumber}</span>
                        </div>
                    )}

                    {/* Separator between hierarchy and parts */}
                    {(boxData.machineName || boxData.modelNumber) && (
                        <div style={{ borderTop: '0.75pt solid #ccc', marginBottom: '1px' }} />
                    )}

                    {/* ── PARTS LIST — fontScale applied HERE ONLY ── */}
                    {partItems ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
                            {partItems.map((item, idx) => (
                                <div key={idx} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '4px',
                                    borderBottom: idx < partItems.length - 1 ? '0.75pt solid #cccccc' : 'none',
                                    paddingBottom: idx < partItems.length - 1 ? '2px' : '0'
                                }}>
                                    <span style={{
                                        fontSize: ps(0.72),
                                        fontWeight: 900,
                                        textTransform: 'uppercase',
                                        lineHeight: 1.15,
                                        flex: 1,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        /* Allow wrapping only when there's a single part */
                                        whiteSpace: partItems.length === 1 ? 'normal' : 'nowrap'
                                    }}>
                                        {item.name || '—'}
                                    </span>
                                    {item.qty && (
                                        <span style={{
                                            background: 'black',
                                            color: 'white',
                                            padding: '1px 6px',
                                            fontSize: ps(0.60),
                                            fontWeight: 900,
                                            letterSpacing: '0.5px',
                                            flexShrink: 0
                                        }}>{item.qty}</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        /* Legacy single-part fallback */
                        <>
                            <div style={{
                                fontSize: ps(0.80),
                                fontWeight: 900,
                                textTransform: 'uppercase',
                                lineHeight: 1.15,
                                wordBreak: 'break-word',
                            }}>
                                {boxData.partContents || 'PART DESCRIPTION'}
                            </div>
                            {boxData.partQty && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                                    {/* "QTY:" label — FIXED size */}
                                    <span style={{ fontSize: '0.44em', fontWeight: 900, color: '#555', textTransform: 'uppercase' }}>QTY:</span>
                                    <span style={{
                                        background: 'black',
                                        color: 'white',
                                        padding: '1px 8px',
                                        fontSize: ps(0.72),
                                        fontWeight: 900,
                                        letterSpacing: '0.5px'
                                    }}>{boxData.partQty}</span>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* ── BOTTOM: Box Number + Weight ── */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                flexShrink: 0
            }}>
                {/* Box Number — FIXED size */}
                <div style={{
                    borderRight: '1.5pt solid black',
                    padding: '5px 8px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    background: '#f5f5f5'
                }}>
                    <span style={{
                        fontSize: '0.44em',
                        fontWeight: 900,
                        color: '#555',
                        textTransform: 'uppercase'
                    }}>BOX / CARTON NO:</span>
                    <span style={{
                        fontSize: '0.92em',
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        marginTop: '1px',
                        lineHeight: 1
                    }}>{boxData.boxNumber || 'BOX 1 OF 1'}</span>
                    {boxData.totalItems != null && boxData.totalItems > 0 && (
                        <span style={{
                            fontSize: '0.46em',
                            fontWeight: 700,
                            color: '#444',
                            marginTop: '2px'
                        }}>{boxData.totalItems} Item{boxData.totalItems !== 1 ? 's' : ''}</span>
                    )}
                </div>
                {/* Weights — FIXED size */}
                <div style={{
                    padding: '5px 8px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: '3px'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ddd', paddingBottom: '2px' }}>
                        <span style={{ fontSize: '0.50em', fontWeight: 900 }}>NET WT:</span>
                        <span style={{ fontSize: '0.60em', fontWeight: 900 }}>
                            {boxData.netWeight ? `${boxData.netWeight} KG` : '—'}
                        </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '1px' }}>
                        <span style={{ fontSize: '0.50em', fontWeight: 900 }}>GROSS WT:</span>
                        <span style={{ fontSize: '0.60em', fontWeight: 900 }}>
                            {boxData.grossWeight ? `${boxData.grossWeight} KG` : '—'}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};
