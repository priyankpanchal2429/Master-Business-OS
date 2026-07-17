import api from './api';

export interface IStickerBatchRow {
    id: number;
    customerName?: string;
    location?: string;
    plantName?: string;
    partName?: string;
    modelNumber?: string;
    qty?: number;
    fontScale?: number;
    consignee?: string;
    poDcNumber?: string;
    boxNumber?: string;
    netWeight?: string;
    grossWeight?: string;
    fragile?: boolean;
    keepDry?: boolean;
    thisSideUp?: boolean;
    partNumber?: string;
    description?: string;
    quantity?: string;
    lotNumber?: string;
    boxReference?: string;
    qcStatus?: string;
    packedBy?: string;
}

export interface IStickerBatch {
    _id?: string;
    batchName: string;
    stickerType: 'part-label' | 'packing-item' | 'packing-box';
    customerOrConsignee?: string;
    layoutPreset: '1x1' | '1x2' | '2x2';
    globalSettings: {
        companyName: string;
        mfgDate: string;
    };
    rows: IStickerBatchRow[];
    createdAt?: string;
    updatedAt?: string;
}

export const getBatches = async (stickerType?: string) => {
    const params = stickerType ? { stickerType } : {};
    const response = await api.get('/sticker-batches', { params });
    return response.data as IStickerBatch[];
};

export const getBatchById = async (id: string) => {
    const response = await api.get(`/sticker-batches/${id}`);
    return response.data as IStickerBatch;
};

export const createBatch = async (data: Partial<IStickerBatch>) => {
    const response = await api.post('/sticker-batches', data);
    return response.data as IStickerBatch;
};

export const updateBatch = async (id: string, data: Partial<IStickerBatch>) => {
    const response = await api.put(`/sticker-batches/${id}`, data);
    return response.data as IStickerBatch;
};

export const deleteBatch = async (id: string) => {
    const response = await api.delete(`/sticker-batches/${id}`);
    return response.data;
};
