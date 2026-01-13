import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
    email: string;
    password_hash: string;
    name: string;
    role: 'OWNER' | 'ADMIN' | 'STAFF';
    status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
    last_login?: Date;
    reset_token?: string;
    reset_token_expires?: Date;
    deleted_at?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const UserSchema: Schema = new Schema({
    email: { type: String, required: true, unique: true },
    password_hash: { type: String, required: true },
    name: { type: String, required: true },
    role: { type: String, enum: ['OWNER', 'ADMIN', 'STAFF'], default: 'STAFF' },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    last_login: { type: Date },
    reset_token: { type: String },
    reset_token_expires: { type: Date },
    deleted_at: { type: Date, default: null }
}, {
    timestamps: true
});

export default mongoose.model<IUser>('User', UserSchema);
