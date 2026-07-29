import mongoose, { Document, Schema } from 'mongoose';

export interface IAttendance extends Document {
  employeeId: mongoose.Types.ObjectId;
  type: 'IN' | 'OUT';
  timestamp: Date;
  photoUrl: string | null;
  source?: 'BIOMETRIC' | 'WEB' | 'MOBILE' | 'MANUAL';
  attendanceDate?: string;
  clockIn?: Date;
  clockOut?: Date | null;
  totalWorkingHours?: number;
  overtimeHours?: number;
  attendanceStatus?: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE' | 'HOLIDAY';
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema: Schema = new Schema({
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  type: { type: String, enum: ['IN', 'OUT'], required: true },
  timestamp: { type: Date, required: true },
  photoUrl: { type: String, default: null },
  source: { type: String, enum: ['BIOMETRIC', 'WEB', 'MOBILE', 'MANUAL'], default: 'MOBILE' },
  attendanceDate: { type: String, default: null },
  clockIn: { type: Date, default: null },
  clockOut: { type: Date, default: null },
  totalWorkingHours: { type: Number, default: 0 },
  overtimeHours: { type: Number, default: 0 },
  attendanceStatus: { type: String, enum: ['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'HOLIDAY'], default: 'PRESENT' }
}, {
  timestamps: true
});

export default mongoose.model<IAttendance>('Attendance', AttendanceSchema);
