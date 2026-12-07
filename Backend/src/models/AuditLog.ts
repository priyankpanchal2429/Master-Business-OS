import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditLog extends Document {
    actor_user_id?: mongoose.Types.ObjectId;
    target_collection: string;
    target_record_id?: string;
    action_type: string;
    old_values?: any;
    new_values?: any;
    createdAt: Date;
}

const AuditLogSchema: Schema = new Schema({
    actor_user_id: { type: Schema.Types.ObjectId, ref: 'User' },
    target_collection: { type: String, required: true },
    target_record_id: { type: String }, // Can be ObjectId string
    action_type: { type: String, required: true },
    old_values: { type: Schema.Types.Mixed },
    new_values: { type: Schema.Types.Mixed }
}, {
    timestamps: { createdAt: true, updatedAt: false }
});

AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ target_collection: 1, action_type: 1, createdAt: -1 });

export default mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
