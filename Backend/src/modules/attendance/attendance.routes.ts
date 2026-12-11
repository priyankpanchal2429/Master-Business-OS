import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { attendanceController } from './attendance.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Configure Multer for local storage inside Backend/public
const uploadDir = path.join(process.cwd(), 'public/uploads/attendance');

// Ensure directory exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MIME_EXTENSION_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const safeExt = MIME_EXTENSION_MAP[file.mimetype] || '.jpg';
    cb(null, `punch-${uniqueSuffix}${safeExt}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (_req, file, cb) => {
    if (MIME_EXTENSION_MAP[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed for attendance photos'));
    }
  }
});

// Routes
// Depending on auth strategy, Kiosk might have a specific token or just use requireAuth
router.get('/kiosk-employees', attendanceController.getKioskEmployees);
router.get('/kiosk-avatar/:id', attendanceController.getKioskAvatar);
router.get('/kiosk-logs', attendanceController.getKioskLogs);
router.get('/kiosk-dashboard', attendanceController.getKioskDashboard);
router.post('/punch', upload.single('photo'), attendanceController.clockPunch);
router.put('/clock-in', attendanceController.upsertClockIn);
router.put('/clock-out', attendanceController.upsertClockOut);
router.put('/punch/:id', attendanceController.editPunch);
router.delete('/punch/:id', attendanceController.deletePunch);
router.get('/logs', protect, attendanceController.getLogs);

export default router;
