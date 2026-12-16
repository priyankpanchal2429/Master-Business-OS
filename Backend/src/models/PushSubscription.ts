import mongoose, { Document, Schema } from 'mongoose';

export interface IPushSubscription extends Document {
    user_id?: mongoose.Types.ObjectId | null;
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
    user_agent: string;
    last_notified_at?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const PushSubscriptionSchema = new Schema<IPushSubscription>(
    {
        user_id: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            default: null,
            index: true,
        },
        endpoint: {
            type: String,
            required: [true, 'Push subscription endpoint is required'],
            unique: true,
            trim: true,
        },
        keys: {
            p256dh: {
                type: String,
                required: [true, 'p256dh key is required'],
                trim: true,
            },
            auth: {
                type: String,
                required: [true, 'auth key is required'],
                trim: true,
            },
        },
        user_agent: {
            type: String,
            trim: true,
            default: '',
        },
        last_notified_at: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

export const PushSubscription = mongoose.model<IPushSubscription>(
    'PushSubscription',
    PushSubscriptionSchema
);

export default PushSubscription;
