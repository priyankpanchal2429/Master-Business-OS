import { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, SafeAreaView,
  ActivityIndicator, Alert, Modal, Image, ScrollView,
  StatusBar, Dimensions, Platform
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import axios from 'axios';
import { Feather, Ionicons } from '@expo/vector-icons';

const API_URL = 'https://master-business-os.onrender.com/api';
const PRIMARY_COLOR = '#1C47C5';
const BG_COLOR = '#F6F8FC';
const SCREEN_WIDTH = Dimensions.get('window').width;
const LATE_THRESHOLD_HOUR = 9; // 9:00 AM

type Employee = {
  _id: string;
  first_name: string;
  last_name: string;
  profile_picture?: string;
};

type DashboardEmployee = Employee & {
  inId?: string | null;
  outId?: string | null;
  inTime?: string | null;
  outTime?: string | null;
  inPhoto?: string | null;
  outPhoto?: string | null;
};

type DashboardData = {
  date: string;
  clockedIn: DashboardEmployee[];
  notClockedIn: Employee[];
};

// ---- DATE HELPERS ----
const getMonday = (d: Date): Date => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (d: Date, n: number): Date => {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
};

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const getWeekNumber = (d: Date): number => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};

const formatDateShort = (d: Date): string =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const toDateStr = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [avatarCache, setAvatarCache] = useState<Record<string, string>>({});

  // Date navigation
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [weekStart, setWeekStart] = useState<Date>(getMonday(new Date()));
  const isToday = isSameDay(selectedDate, today);

  // Kiosk Flow State
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showActionSheet, setShowActionSheet] = useState(false);

  // Camera State
  const [showCamera, setShowCamera] = useState(false);
  const [punchType, setPunchType] = useState<'IN' | 'OUT' | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<any>(null);
  const cameraRef = useRef<CameraView>(null);

  // ImageViewer State
  const [viewImageUrl, setViewImageUrl] = useState<string | null>(null);

  // Edit Time State
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [editPunchId, setEditPunchId] = useState<string | null>(null);
  const [editPunchTime, setEditPunchTime] = useState<Date>(new Date());
  const [editPunchType, setEditPunchType] = useState<'IN' | 'OUT' | null>(null);
  const [editEmployeeName, setEditEmployeeName] = useState<string>('');
  const [editHour, setEditHour] = useState('12');
  const [editMinute, setEditMinute] = useState('00');
  const [editAmPm, setEditAmPm] = useState<'AM' | 'PM'>('AM');

  useEffect(() => {
    fetchEmployees();
    const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timeInterval);
  }, []);

  // Refetch dashboard whenever selectedDate changes
  useEffect(() => {
    fetchDashboardForDate(selectedDate);
  }, [selectedDate]);

  // Auto-refresh today's dashboard every 30s
  useEffect(() => {
    if (!isToday) return;
    const interval = setInterval(() => fetchDashboardForDate(selectedDate), 30000);
    return () => clearInterval(interval);
  }, [isToday]);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_URL}/attendance/kiosk-employees`);
      setEmployees(response.data);
      loadAvatars(response.data);
    } catch (error) {
      console.error('Failed to fetch employees', error);
    }
  };

  const loadAvatars = async (empList: Employee[]) => {
    for (const emp of empList) {
      try {
        const res = await axios.get(`${API_URL}/attendance/kiosk-avatar/${emp._id}`);
        if (res.data?.avatar) {
          setAvatarCache(prev => ({ ...prev, [emp._id]: res.data.avatar }));
        }
      } catch { /* skip */ }
    }
  };

  const fetchDashboardForDate = async (date: Date) => {
    try {
      const dateStr = toDateStr(date);
      const response = await axios.get(`${API_URL}/attendance/kiosk-dashboard?date=${dateStr}`);
      setDashboard(response.data);
    } catch (error) {
      console.error('Failed to fetch dashboard', error);
    }
  };

  // Alias for punch success refresh
  const fetchDashboard = () => fetchDashboardForDate(selectedDate);

  if (!permission) return <View style={styles.container} />;
  if (!permission.granted) {
    return (
      <View style={[styles.container, { justifyContent: 'center', padding: 24 }]}>
        <Feather name="camera-off" size={48} color="#94A3B8" style={{ alignSelf: 'center', marginBottom: 24 }} />
        <Text style={{ textAlign: 'center', marginBottom: 32, color: '#475569', fontSize: 16 }}>
          Camera access is required for Kiosk Attendance.
        </Text>
        <TouchableOpacity style={styles.btnPrimary} onPress={requestPermission}>
          <Text style={styles.btnPrimaryText}>Allow Camera Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---- DATE NAVIGATION ----
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekNum = getWeekNumber(selectedDate);
  const weekEnd = addDays(weekStart, 6);

  const navigateWeek = (dir: -1 | 1) => {
    const newStart = addDays(weekStart, dir * 7);
    setWeekStart(newStart);
    setSelectedDate(newStart);
  };

  const selectDate = (d: Date) => {
    setSelectedDate(d);
    // If the selected date is in a different week, update weekStart
    const newMonday = getMonday(d);
    if (!isSameDay(newMonday, weekStart)) {
      setWeekStart(newMonday);
    }
  };

  const quickFilter = (type: 'today' | 'yesterday' | 'thisWeek' | 'lastWeek') => {
    const now = new Date();
    switch (type) {
      case 'today':
        selectDate(now);
        break;
      case 'yesterday':
        selectDate(addDays(now, -1));
        break;
      case 'thisWeek':
        selectDate(getMonday(now));
        break;
      case 'lastWeek':
        selectDate(addDays(getMonday(now), -7));
        break;
    }
  };

  // ---- ATTENDANCE LOGIC ----
  const handleEmployeeTap = (employee: Employee) => {
    if (!isToday) return; // Only allow punching on today
    setSelectedEmployee(employee);
    setShowActionSheet(true);
  };

  const initiatePunch = (type: 'IN' | 'OUT') => {
    setShowActionSheet(false);
    setPunchType(type);
    setShowCamera(true);
    setCapturedPhoto(null);
  };

  const handleCapture = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.5, mirror: false });
      setCapturedPhoto(photo);
    } catch (error) {
      Alert.alert('Error', 'Failed to capture photo');
    }
  };

  const submitPunch = async () => {
    if (!capturedPhoto || !selectedEmployee || !punchType) return;
    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('employeeId', selectedEmployee._id);
      formData.append('type', punchType);
      formData.append('timestamp', new Date().toISOString());
      formData.append('photo', {
        uri: capturedPhoto.uri, name: `photo.jpg`, type: 'image/jpeg'
      } as any);

      await axios.post(`${API_URL}/attendance/punch`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000
      });

      Alert.alert('Success', `Clocked ${punchType} successfully!`);
      fetchDashboard();
      setShowCamera(false);
      setPunchType(null);
      setCapturedPhoto(null);
      setSelectedEmployee(null);
    } catch (error: any) {
      console.error('Punch error:', error?.response?.data || error.message || error);
      Alert.alert('Error', 'Failed to save attendance record.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeletePunch = (punchId: string) => {
    Alert.alert('Delete Punch', 'Are you sure you want to remove this attendance record?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await axios.delete(`${API_URL}/attendance/punch/${punchId}`);
            fetchDashboard();
          } catch (e) { Alert.alert('Error', 'Could not delete punch'); }
        }
      }
    ]);
  };

  const handleEditTime = (punchId: string, currentTimeStr: string, empName: string, type: 'IN'|'OUT') => {
    const date = new Date(currentTimeStr);
    let h = date.getHours();
    const m = date.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    setEditPunchId(punchId);
    setEditPunchTime(date);
    setEditEmployeeName(empName);
    setEditPunchType(type);
    setEditHour(h.toString());
    setEditMinute(m.toString().padStart(2, '0'));
    setEditAmPm(ampm);
    setShowTimePicker(true);
  };

  const saveEditedTime = async () => {
    if (!editPunchId) return;
    try {
      let h = parseInt(editHour, 10) || 12;
      const m = parseInt(editMinute, 10) || 0;
      if (editAmPm === 'PM' && h !== 12) h += 12;
      if (editAmPm === 'AM' && h === 12) h = 0;
      const newDate = new Date(editPunchTime);
      newDate.setHours(h, m, 0, 0);
      await axios.put(`${API_URL}/attendance/punch/${editPunchId}`, { timestamp: newDate.toISOString() });
      fetchDashboard();
      setShowTimePicker(false);
      setEditPunchId(null);
    } catch (e) { Alert.alert('Error', 'Could not update time'); }
  };

  const adjustTime = (field: 'hour' | 'minute', direction: 1 | -1) => {
    if (field === 'hour') {
      let h = parseInt(editHour, 10) + direction;
      if (h > 12) h = 1; if (h < 1) h = 12;
      setEditHour(h.toString());
    } else {
      let m = parseInt(editMinute, 10) + direction;
      if (m > 59) m = 0; if (m < 0) m = 59;
      setEditMinute(m.toString().padStart(2, '0'));
    }
  };

  // ---- HELPERS ----
  const formatTime = (timestamp: string) =>
    new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

  const getPhotoUrl = (photoPath: string | null | undefined) => {
    if (!photoPath) return null;
    if (photoPath.startsWith('http')) return photoPath;
    return `${API_URL.replace('/api', '')}${photoPath}`;
  };

  const calcTotalHours = (inTime: string | null | undefined, outTime: string | null | undefined): string => {
    if (!inTime || !outTime) return '—';
    const diff = new Date(outTime).getTime() - new Date(inTime).getTime();
    if (diff < 0) return '—';
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    return `${hrs}h ${mins}m`;
  };

  const getStatusBadge = (emp: DashboardEmployee): { label: string; color: string; bg: string } => {
    if (!emp.inTime) return { label: 'Absent', color: '#64748B', bg: '#F1F5F9' };
    const inHour = new Date(emp.inTime).getHours();
    if (inHour >= LATE_THRESHOLD_HOUR) return { label: 'Late', color: '#D97706', bg: '#FFFBEB' };
    return { label: 'Present', color: '#059669', bg: '#ECFDF5' };
  };

  const renderAvatar = (employee: Employee, size: number = 48) => {
    const avatarUri = avatarCache[employee._id] || employee.profile_picture;
    if (avatarUri) {
      return (
        <Image source={{ uri: avatarUri }}
          style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#E2E8F0' }}
        />
      );
    }
    const initials = `${employee.first_name?.[0] || ''}${employee.last_name?.[0] || ''}`.toUpperCase();
    return (
      <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}>
        <Text style={[styles.avatarInitials, { fontSize: size * 0.4 }]}>{initials}</Text>
      </View>
    );
  };

  const getEmployeeStatus = (empId: string): DashboardEmployee | undefined =>
    dashboard?.clockedIn.find(e => e._id === empId);

  // ---- CAMERA VIEW ----
  if (showCamera) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <StatusBar barStyle="light-content" />
        {capturedPhoto ? (
          <View style={{ flex: 1 }}>
            <Image source={{ uri: capturedPhoto.uri }} style={{ flex: 1 }} />
            <SafeAreaView style={styles.cameraOverlay}>
              <View style={styles.previewHeader}>
                <Text style={styles.previewHeaderText}>Preview Photo</Text>
              </View>
              <View style={styles.previewFooter}>
                <TouchableOpacity style={styles.retakeBtn} onPress={() => setCapturedPhoto(null)} disabled={isLoading}>
                  <Feather name="refresh-ccw" size={20} color="#FFF" />
                  <Text style={styles.retakeBtnText}>Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.usePhotoBtn} onPress={submitPunch} disabled={isLoading}>
                  {isLoading ? <ActivityIndicator color="#FFF" /> : (
                    <><Ionicons name="checkmark-circle" size={24} color="#FFF" /><Text style={styles.usePhotoBtnText}>Use Photo</Text></>
                  )}
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>
        ) : (
          <CameraView style={{ flex: 1 }} facing="front" ref={cameraRef}>
            <SafeAreaView style={styles.cameraOverlay}>
              <View style={styles.cameraHeader}>
                <TouchableOpacity onPress={() => setShowCamera(false)} style={styles.closeCameraBtn}>
                  <Feather name="x" size={28} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.cameraHeaderText}>Clock {punchType} — {selectedEmployee?.first_name}</Text>
                <View style={{ width: 44 }} />
              </View>
              <View style={styles.cameraFooter}>
                <TouchableOpacity style={styles.captureBtn} onPress={handleCapture}>
                  <View style={styles.captureBtnInner} />
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </CameraView>
        )}
      </View>
    );
  }

  // ---- MAIN VIEW ----
  // Build full attendance list for the selected date (clocked in + absent)
  const allForDate = dashboard ? [
    ...dashboard.clockedIn,
    ...dashboard.notClockedIn.map(e => ({ ...e, inTime: null, outTime: null, inId: null, outId: null, inPhoto: null, outPhoto: null } as DashboardEmployee))
  ] : [];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={BG_COLOR} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Kiosk</Text>
          <Text style={styles.headerDate}>
            {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </Text>
          <Text style={styles.headerTime}>
            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
          </Text>
        </View>

        {/* WEEK INFO & DATE NAVIGATION (ALWAYS ON TOP) */}
        <View style={styles.historySection}>
          <Text style={styles.weekInfoText}>Week {weekNum} • {formatDateShort(weekStart)} – {formatDateShort(weekEnd)}</Text>

          <View style={styles.datePickerRow}>
            <TouchableOpacity onPress={() => navigateWeek(-1)} style={styles.weekNavBtn}>
              <Feather name="chevron-left" size={22} color="#475569" />
            </TouchableOpacity>
            {weekDays.map((day, i) => {
              const isSelected = isSameDay(day, selectedDate);
              const isDayToday = isSameDay(day, today);
              return (
                <TouchableOpacity key={i} style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                  onPress={() => selectDate(day)} activeOpacity={0.7}>
                  <Text style={[styles.dayLabel, isSelected && styles.dayLabelSelected]}>{DAY_LABELS[i]}</Text>
                  <Text style={[styles.dayNum, isSelected && styles.dayNumSelected]}>{day.getDate()}</Text>
                  {isDayToday && !isSelected && <View style={styles.todayDot} />}
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity onPress={() => navigateWeek(1)} style={styles.weekNavBtn}>
              <Feather name="chevron-right" size={22} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickFilters}>
            {[
              { label: 'Today', key: 'today' as const },
              { label: 'Yesterday', key: 'yesterday' as const },
              { label: 'This Week', key: 'thisWeek' as const },
              { label: 'Last Week', key: 'lastWeek' as const },
            ].map(f => (
              <TouchableOpacity key={f.key} style={[styles.filterChip,
                f.key === 'today' && isToday && styles.filterChipActive
              ]} onPress={() => quickFilter(f.key)}>
                <Text style={[styles.filterChipText,
                  f.key === 'today' && isToday && styles.filterChipTextActive
                ]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* EMPLOYEE GRID (only on Today) */}
        {isToday && (
          <View style={styles.gridSection}>
            <Text style={styles.sectionLabel}>Select Identity</Text>
            <View style={styles.employeeGrid}>
              {employees.map(emp => {
                const status = getEmployeeStatus(emp._id);
                const isWorking = status && status.inTime && !status.outTime;
                const isDone = status && status.outTime;
                return (
                  <TouchableOpacity key={emp._id} style={styles.gridItem} activeOpacity={0.7}
                    onPress={() => handleEmployeeTap(emp)}>
                    <View style={styles.gridAvatarWrapper}>
                      {renderAvatar(emp, 56)}
                      {isWorking && <View style={styles.statusDotWorking} />}
                      {isDone && <View style={styles.statusDotDone} />}
                    </View>
                    <Text style={styles.gridName} numberOfLines={1}>{emp.first_name}</Text>
                    {isWorking && status?.inTime && <Text style={styles.gridStatusIn}>{formatTime(status.inTime)}</Text>}
                    {isDone && <Text style={styles.gridStatusDone}>Done</Text>}
                    {!isWorking && !isDone && <Text style={styles.gridStatusOut}>Absent</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* STATS BAR */}
        {dashboard && (
          <View style={styles.statsBar}>
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{dashboard.clockedIn.length}</Text>
              <Text style={styles.statLabel}>Present</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{dashboard.notClockedIn.length}</Text>
              <Text style={styles.statLabel}>Absent</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>
                {dashboard.clockedIn.filter(e => {
                  if (!e.inTime) return false;
                  return new Date(e.inTime).getHours() >= LATE_THRESHOLD_HOUR;
                }).length}
              </Text>
              <Text style={styles.statLabel}>Late</Text>
            </View>
          </View>
        )}

        {/* ATTENDANCE LOG */}
        <Text style={[styles.sectionLabel, { marginTop: 24 }]}>
          Attendance Log — {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </Text>

        {allForDate.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="calendar" size={24} color="#CBD5E1" />
            <Text style={styles.emptyText}>No records for this date.</Text>
          </View>
        ) : (
          allForDate.map(emp => {
            const badge = getStatusBadge(emp);
            return (
              <View key={emp._id} style={styles.logRow}>
                {renderAvatar(emp, 40)}
                <View style={styles.logInfo}>
                  <View style={styles.logTopRow}>
                    <Text style={styles.logName} numberOfLines={1}>{emp.first_name} {emp.last_name}</Text>
                    <View style={[styles.logBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.logBadgeText, { color: badge.color }]}>{badge.label}</Text>
                    </View>
                  </View>

                  {/* Selfie Photos Row */}
                  {(emp.inPhoto || emp.outPhoto) && (
                    <View style={styles.selfieRow}>
                      {emp.inPhoto && (
                        <TouchableOpacity onPress={() => setViewImageUrl(getPhotoUrl(emp.inPhoto))} style={styles.selfieContainer}>
                          <Image source={{ uri: getPhotoUrl(emp.inPhoto)! }} style={styles.selfieLarge} />
                          <View style={[styles.selfieLabel, { backgroundColor: 'rgba(16,185,129,0.85)' }]}>
                            <Text style={styles.selfieLabelText}>IN</Text>
                          </View>
                        </TouchableOpacity>
                      )}
                      {emp.outPhoto && (
                        <TouchableOpacity onPress={() => setViewImageUrl(getPhotoUrl(emp.outPhoto))} style={styles.selfieContainer}>
                          <Image source={{ uri: getPhotoUrl(emp.outPhoto)! }} style={styles.selfieLarge} />
                          <View style={[styles.selfieLabel, { backgroundColor: 'rgba(244,63,94,0.85)' }]}>
                            <Text style={styles.selfieLabelText}>OUT</Text>
                          </View>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <View style={styles.logTimesRow}>
                    {/* IN */}
                    <View style={styles.logTimeBlock}>
                      <Text style={styles.logTimeLabel}>IN</Text>
                      <Text style={styles.logTimeVal}>{emp.inTime ? formatTime(emp.inTime) : '—'}</Text>
                      {isToday && emp.inId && (
                        <>
                          <TouchableOpacity style={styles.logIconBtn}
                            onPress={() => handleEditTime(emp.inId!, emp.inTime!, emp.first_name, 'IN')}>
                            <Feather name="edit-2" size={12} color="#94A3B8" />
                          </TouchableOpacity>
                          <TouchableOpacity style={styles.logIconBtn} onPress={() => handleDeletePunch(emp.inId!)}>
                            <Feather name="trash-2" size={12} color="#EF4444" />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>

                    {/* OUT */}
                    <View style={styles.logTimeBlock}>
                      <Text style={[styles.logTimeLabel, { color: '#BE123C' }]}>OUT</Text>
                      <Text style={styles.logTimeVal}>{emp.outTime ? formatTime(emp.outTime) : '—'}</Text>
                      {isToday && emp.outId && (
                        <>
                          <TouchableOpacity style={styles.logIconBtn}
                            onPress={() => handleEditTime(emp.outId!, emp.outTime!, emp.first_name, 'OUT')}>
                            <Feather name="edit-2" size={12} color="#94A3B8" />
                          </TouchableOpacity>
                          <TouchableOpacity style={styles.logIconBtn} onPress={() => handleDeletePunch(emp.outId!)}>
                            <Feather name="trash-2" size={12} color="#EF4444" />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ACTION SHEET FOR SELECTED EMPLOYEE */}
      <Modal visible={showActionSheet} transparent animationType="fade">
        <View style={styles.bottomSheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowActionSheet(false)} activeOpacity={1} />
          <View style={styles.bottomSheet}>
            {selectedEmployee && (
              <>
                <View style={styles.sheetProfileRow}>
                  {renderAvatar(selectedEmployee, 64)}
                  <View style={styles.sheetProfileInfo}>
                    <Text style={styles.sheetName}>{selectedEmployee.first_name} {selectedEmployee.last_name}</Text>
                    {(() => {
                      const st = getEmployeeStatus(selectedEmployee._id);
                      if (st && st.inTime && !st.outTime) return <Text style={{color:'#059669',fontWeight:'600'}}>Currently Working</Text>;
                      if (st && st.outTime) return <Text style={{color:'#64748B',fontWeight:'600'}}>Shift Completed</Text>;
                      return <Text style={{color:'#64748B',fontWeight:'600'}}>Not Arrived</Text>;
                    })()}
                  </View>
                </View>
                <View style={styles.sheetActionsStack}>
                  {(() => {
                    const st = getEmployeeStatus(selectedEmployee._id);
                    const isWorking = st && st.inTime && !st.outTime;
                    return isWorking ? (
                      <TouchableOpacity style={[styles.mainActionBtn, { backgroundColor: '#F43F5E' }]} onPress={() => initiatePunch('OUT')}>
                        <Text style={styles.mainActionText}>Clock Out</Text>
                        <Feather name="log-out" size={20} color="#FFF" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={[styles.mainActionBtn, { backgroundColor: PRIMARY_COLOR }]} onPress={() => initiatePunch('IN')}>
                        <Text style={styles.mainActionText}>Clock In</Text>
                        <Feather name="log-in" size={20} color="#FFF" />
                      </TouchableOpacity>
                    );
                  })()}
                  <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setShowActionSheet(false)}>
                    <Text style={styles.sheetCancelText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* IMAGE VIEWER */}
      <Modal visible={!!viewImageUrl} transparent animationType="fade">
        <View style={styles.imageViewerOverlay}>
          <TouchableOpacity style={styles.closeViewerBtn} onPress={() => setViewImageUrl(null)}>
            <Feather name="x" size={32} color="#FFF" />
          </TouchableOpacity>
          {viewImageUrl && <Image source={{ uri: viewImageUrl }} style={styles.fullScreenImage} resizeMode="contain" />}
        </View>
      </Modal>

      {/* TIME EDIT MODAL */}
      <Modal visible={showTimePicker} transparent animationType="fade">
        <View style={styles.bottomSheetOverlay}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Edit {editPunchType} Time</Text>
              <Text style={styles.sheetSub}>{editEmployeeName}</Text>
            </View>
            <View style={styles.pickerContainer}>
              <View style={styles.customTimePicker}>
                <View style={styles.timeColumn}>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('hour', 1)}>
                    <Feather name="chevron-up" size={24} color="#64748B" />
                  </TouchableOpacity>
                  <View style={styles.timeValueBox}>
                    <Text style={styles.timeValueText}>{editHour.padStart(2, '0')}</Text>
                  </View>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('hour', -1)}>
                    <Feather name="chevron-down" size={24} color="#64748B" />
                  </TouchableOpacity>
                </View>
                <Text style={styles.timeSeparator}>:</Text>
                <View style={styles.timeColumn}>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('minute', 1)}>
                    <Feather name="chevron-up" size={24} color="#64748B" />
                  </TouchableOpacity>
                  <View style={styles.timeValueBox}>
                    <Text style={styles.timeValueText}>{editMinute}</Text>
                  </View>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('minute', -1)}>
                    <Feather name="chevron-down" size={24} color="#64748B" />
                  </TouchableOpacity>
                </View>
                <View style={styles.ampmColumn}>
                  <TouchableOpacity style={[styles.ampmBtn, editAmPm === 'AM' && styles.ampmBtnActive]} onPress={() => setEditAmPm('AM')}>
                    <Text style={[styles.ampmText, editAmPm === 'AM' && styles.ampmTextActive]}>AM</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.ampmBtn, editAmPm === 'PM' && styles.ampmBtnActive]} onPress={() => setEditAmPm('PM')}>
                    <Text style={[styles.ampmText, editAmPm === 'PM' && styles.ampmTextActive]}>PM</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setShowTimePicker(false)}>
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetSaveBtn} onPress={saveEditedTime}>
                <Text style={styles.sheetSaveText}>Save Time</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_COLOR },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 60 },
  btnPrimary: { backgroundColor: PRIMARY_COLOR, padding: 16, borderRadius: 12, alignItems: 'center' },
  btnPrimaryText: { color: '#FFF', fontSize: 16, fontWeight: '600' },

  // Header
  header: { alignItems: 'center', marginBottom: 36 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: PRIMARY_COLOR, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 8 },
  headerDate: { fontSize: 26, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  headerTime: { fontSize: 16, fontWeight: '500', color: '#64748B' },

  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },

  // Grid
  gridSection: { marginBottom: 32 },
  employeeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: (SCREEN_WIDTH - 40 - 36) / 4, alignItems: 'center', marginBottom: 8 },
  gridAvatarWrapper: { position: 'relative', marginBottom: 6 },
  statusDotWorking: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#10B981', borderWidth: 2, borderColor: BG_COLOR },
  statusDotDone: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#64748B', borderWidth: 2, borderColor: BG_COLOR },
  gridName: { fontSize: 13, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  gridStatusIn: { fontSize: 11, fontWeight: '600', color: '#059669', textAlign: 'center' },
  gridStatusDone: { fontSize: 11, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  gridStatusOut: { fontSize: 11, fontWeight: '600', color: '#CBD5E1', textAlign: 'center' },

  // Attendance History
  historySection: { marginBottom: 40 },
  weekInfoText: { fontSize: 14, fontWeight: '600', color: '#475569', textAlign: 'center', marginBottom: 16 },

  // Date Picker
  datePickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16, gap: 4 },
  weekNavBtn: { padding: 8 },
  dayCell: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 14, minWidth: 40 },
  dayCellSelected: { backgroundColor: PRIMARY_COLOR },
  dayLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', marginBottom: 4 },
  dayLabelSelected: { color: 'rgba(255,255,255,0.8)' },
  dayNum: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  dayNumSelected: { color: '#FFFFFF' },
  todayDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: PRIMARY_COLOR, marginTop: 4 },

  // Quick Filters
  quickFilters: { gap: 10, marginBottom: 20, paddingHorizontal: 4 },
  filterChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 100, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  filterChipActive: { backgroundColor: PRIMARY_COLOR, borderColor: PRIMARY_COLOR },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },

  // Stats Bar
  statsBar: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, alignItems: 'center', justifyContent: 'space-around' },
  statItem: { alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  statLabel: { fontSize: 12, fontWeight: '500', color: '#64748B', marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: '#F1F5F9' },

  // Attendance Log Rows
  logRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', padding: 14, borderRadius: 16, marginBottom: 10, gap: 12, alignItems: 'flex-start' },
  logInfo: { flex: 1 },
  logTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  logName: { fontSize: 15, fontWeight: '600', color: '#0F172A', flex: 1 },
  logBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 },
  logBadgeText: { fontSize: 11, fontWeight: '700' },
  logTimesRow: { flexDirection: 'row', gap: 10 },
  logTimeBlock: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 8, gap: 5, flex: 1 },
  logTimeLabel: { fontSize: 10, fontWeight: '800', color: '#64748B' },
  logTimeVal: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  logIconBtn: { padding: 3 },
  selfieRow: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  selfieContainer: { position: 'relative', borderRadius: 12, overflow: 'hidden' },
  selfieLarge: { width: 72, height: 72, backgroundColor: '#E2E8F0' },
  selfieLabel: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingVertical: 2, alignItems: 'center' },
  selfieLabelText: { color: '#FFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

  emptyState: { alignItems: 'center', paddingVertical: 32, backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#F1F5F9', borderStyle: 'dashed' },
  emptyText: { color: '#94A3B8', fontSize: 14, fontWeight: '500', marginTop: 8 },

  // Avatars
  avatarFallback: { backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center' },
  avatarInitials: { fontWeight: '700', color: '#475569' },

  // Main Action
  mainActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, borderRadius: 100, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 8 },
  mainActionText: { fontSize: 18, fontWeight: '700', color: '#FFF' },

  // Bottom Sheet
  bottomSheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: '#FFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  sheetProfileRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 },
  sheetProfileInfo: { flex: 1 },
  sheetName: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  sheetActionsStack: { gap: 16 },
  sheetHeader: { marginBottom: 24, alignItems: 'center' },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  sheetSub: { fontSize: 15, color: '#64748B', marginTop: 4 },
  sheetActions: { flexDirection: 'row', gap: 16 },
  sheetCancelBtn: { flex: 1, paddingVertical: 16, backgroundColor: '#F1F5F9', borderRadius: 16, alignItems: 'center' },
  sheetCancelText: { fontSize: 16, fontWeight: '600', color: '#475569' },
  sheetSaveBtn: { flex: 1, paddingVertical: 16, backgroundColor: PRIMARY_COLOR, borderRadius: 16, alignItems: 'center' },
  sheetSaveText: { fontSize: 16, fontWeight: '600', color: '#FFF' },

  // Time Picker
  pickerContainer: { alignItems: 'center', marginBottom: 32 },
  customTimePicker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  timeColumn: { alignItems: 'center' },
  timeAdjustBtn: { padding: 12, backgroundColor: '#F8FAFC', borderRadius: 12 },
  timeValueBox: { marginVertical: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#F1F5F9', borderRadius: 16, minWidth: 70, alignItems: 'center' },
  timeValueText: { fontSize: 28, fontWeight: '700', color: '#0F172A' },
  timeSeparator: { fontSize: 32, fontWeight: '700', color: '#94A3B8', marginBottom: 8 },
  ampmColumn: { gap: 12, marginLeft: 8 },
  ampmBtn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#F1F5F9' },
  ampmBtnActive: { backgroundColor: PRIMARY_COLOR },
  ampmText: { fontSize: 16, fontWeight: '700', color: '#64748B' },
  ampmTextActive: { color: '#FFF' },

  // Camera
  cameraOverlay: { flex: 1, justifyContent: 'space-between', backgroundColor: 'transparent' },
  cameraHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24 },
  closeCameraBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  cameraHeaderText: { color: '#FFF', fontSize: 16, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  cameraFooter: { paddingBottom: 60, alignItems: 'center' },
  captureBtn: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.4)', justifyContent: 'center', alignItems: 'center' },
  captureBtnInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFF' },
  previewHeader: { padding: 24, alignItems: 'center' },
  previewHeaderText: { color: '#FFF', fontSize: 18, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  previewFooter: { flexDirection: 'row', paddingHorizontal: 24, paddingBottom: 60, gap: 16 },
  retakeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 18, borderRadius: 16 },
  retakeBtnText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  usePhotoBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#10B981', paddingVertical: 18, borderRadius: 16 },
  usePhotoBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },

  // Image Viewer
  imageViewerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  closeViewerBtn: { position: 'absolute', top: 40, right: 20, padding: 12, zIndex: 10 },
  fullScreenImage: { width: '100%', height: '80%' },
});
