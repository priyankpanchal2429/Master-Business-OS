export type StudioTab = 'part-label' | 'packing-box';

export type LayoutPreset = '1x1' | '1x2' | '2x2';

export type PrintOrientation = 'portrait' | 'landscape';

export interface StudioRow {
    id: number;
    qty: number;
    fontScale: number;

    // Part Label fields
    customerName?: string;
    location?: string;
    plantName?: string;
    partName?: string;
    modelNumber?: string;

    // Packing Box fields
    shipTo1?: string;
    shipTo2?: string;
    boxNumber?: string;
    netWeight?: string;
    boxPartItems?: { name: string; qty: string; imageUrl?: string }[];
    grossWeight?: string;
    boxMachineName?: string;
    boxModelNumber?: string;
    boxPartContents?: string;
    boxPartQty?: string;
    boxPartImageUrl?: string;

    // Packing Item fields
    partNumber?: string;
    description?: string;
    quantity?: string;
    lotNumber?: string;
    boxReference?: string;
    qcStatus?: string;
    packedBy?: string;
}

export interface GlobalSettings {
    companyName: string;
    companyAddress: string;
    companyPhone: string;
    mfgDate: string;
    showDate: boolean;
}
