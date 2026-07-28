import mongoose, { Document, Schema } from 'mongoose';

export interface IAttendance extends Document {
  employeeId: mongoose.Types.ObjectId;
  type: 'IN' | 'OUT';
  timestamp: Date;
  photoUrl: string | null;
  source?: 'MOBILE' | 'BIOMETRIC' | 'MANUAL';
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema: Schema = new Schema({
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  type: { type: String, enum: ['IN', 'OUT'], required: true },
  timestamp: { type: Date, required: true },
  photoUrl: { type: String, default: null },
  source: { type: String, enum: ['MOBILE', 'BIOMETRIC', 'MANUAL'], default: 'MOBILE' }
}, {
  timestamps: true
});

export default mongoose.model<IAttendance>('Attendance', AttendanceSchema);
