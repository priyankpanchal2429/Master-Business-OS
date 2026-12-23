import { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, SafeAreaView,
  ActivityIndicator, Alert, Modal, Image, ScrollView,
  StatusBar, Dimensions, Platform, RefreshControl, AppState
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import axios from 'axios';
import { Feather, Ionicons } from '@expo/vector-icons';

const API_URL = 'https://master-business-os-ubqy.onrender.com/api';
const PRIMARY_COLOR = '#1C47C5';
const BG_COLOR = '#F6F8FC';
const SCREEN_WIDTH = Dimensions.get('window').width;
const LATE_THRESHOLD_HOUR = 9;

type Employee = { _id: string; first_name: string; last_name: string; biometric_id?: string; employee_no?: string; sequence?: number; profile_picture?: string };
type DashboardEmployee = Employee & {
  inId?: string | null; outId?: string | null;
  inTime?: string | null; outTime?: string | null;
  inPhoto?: string | null; outPhoto?: string | null;
};
type DashboardData = { date: string; clockedIn: DashboardEmployee[]; notClockedIn: Employee[] };
type TabName = 'home' | 'history';

// ---- DATE HELPERS ----
const getMonday = (d: Date): Date => {
  const date = new Date(d); const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff); date.setHours(0, 0, 0, 0); return date;
};
const addDays = (d: Date, n: number): Date => { const date = new Date(d); date.setDate(date.getDate() + n); return date; };
const isSameDay = (a: Date, b: Date): boolean => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const getWeekNumber = (d: Date): number => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};
const formatDateShort = (d: Date): string => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const toDateStr = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [todayDashboard, setTodayDashboard] = useState<DashboardData | null>(null);
  const [historyDashboard, setHistoryDashboard] = useState<DashboardData | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [avatarCache, setAvatarCache] = useState<Record<string, string>>({});

  // Navigation
  const [activeTab, setActiveTab] = useState<TabName>('home');

  // History date navigation
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [weekStart, setWeekStart] = useState<Date>(getMonday(new Date()));

  // Kiosk Flow
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showActionSheet, setShowActionSheet] = useState(false);

  // Camera
  const [showCamera, setShowCamera] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('front');
  const [punchType, setPunchType] = useState<'IN' | 'OUT' | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<any>(null);
  const cameraRef = useRef<CameraView>(null);

  // Image Viewer
  const [viewImageUrl, setViewImageUrl] = useState<string | null>(null);

  // Edit Time
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [editPunchId, setEditPunchId] = useState<string | null>(null);
  const [editPunchTime, setEditPunchTime] = useState<Date>(new Date());
  const [editPunchType, setEditPunchType] = useState<'IN' | 'OUT' | null>(null);
  const [editEmployeeName, setEditEmployeeName] = useState<string>('');
  const [editHour, setEditHour] = useState('12');
  const [editMinute, setEditMinute] = useState('00');
  const [editAmPm, setEditAmPm] = useState<'AM' | 'PM'>('AM');

  // ---- EFFECTS ----
  useEffect(() => {
    console.warn("!!! ATTENDANCE APP UPDATED - VERSION 2.1 !!!");
    fetchEmployees();
    fetchTodayDashboard();
    const t1 = setInterval(() => setCurrentTime(new Date()), 1000);
    const t2 = setInterval(() => {
      fetchTodayDashboard();
      fetchEmployees();
    }, 30000);
    return () => { clearInterval(t1); clearInterval(t2); };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        onRefresh();
      }
    });
    return () => subscription.remove();
  }, [onRefresh]);

  useEffect(() => {
    if (activeTab === 'history') fetchHistoryDashboard(selectedDate);
  }, [selectedDate, activeTab]);

  // ---- DATA ----
  const fetchEmployees = async () => {
    try {
      const res = await axios.get(`${API_URL}/attendance/kiosk-employees`);
      setEmployees(res.data);
      loadAvatars(res.data);
    } catch (e) { console.error('Failed to fetch employees', e); }
  };

  const loadAvatars = async (list: Employee[]) => {
    for (const emp of list) {
      try {
        const res = await axios.get(`${API_URL}/attendance/kiosk-avatar/${emp._id}`);
        if (res.data?.avatar) setAvatarCache(prev => ({ ...prev, [emp._id]: res.data.avatar }));
      } catch { /* skip */ }
    }
  };

  const fetchTodayDashboard = async () => {
    try {
      const offset = new Date().getTimezoneOffset();
      const res = await axios.get(`${API_URL}/attendance/kiosk-dashboard?date=${toDateStr(new Date())}&offset=${offset}`);
      setTodayDashboard(res.data);
    } catch (e) { console.error('Failed to fetch today dashboard', e); }
  };

  const fetchHistoryDashboard = async (date: Date) => {
    try {
      const offset = new Date().getTimezoneOffset();
      const res = await axios.get(`${API_URL}/attendance/kiosk-dashboard?date=${toDateStr(date)}&offset=${offset}`);
      setHistoryDashboard(res.data);
    } catch (e) { console.error('Failed to fetch history dashboard', e); }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchEmployees(),
        activeTab === 'home' ? fetchTodayDashboard() : fetchHistoryDashboard(selectedDate)
      ]);
    } catch (e) {
      console.error('Refresh error:', e);
    } finally {
      setRefreshing(false);
    }
  }, [activeTab, selectedDate]);

  if (!permission) return <View style={styles.container} />;
  if (!permission.granted) {
    return (
      <View style={[styles.container, { justifyContent: 'center', padding: 24 }]}>
        <Feather name="camera-off" size={48} color="#94A3B8" style={{ alignSelf: 'center', marginBottom: 24 }} />
        <Text style={{ textAlign: 'center', marginBottom: 32, color: '#475569', fontSize: 16 }}>Camera access is required.</Text>
        <TouchableOpacity style={styles.btnPrimary} onPress={requestPermission}>
          <Text style={styles.btnPrimaryText}>Allow Camera Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---- ATTENDANCE ACTIONS ----
  const handleEmployeeTap = (employee: Employee) => { setSelectedEmployee(employee); setShowActionSheet(true); };
  const initiatePunch = (type: 'IN' | 'OUT') => { setShowActionSheet(false); setPunchType(type); setShowCamera(true); setCapturedPhoto(null); };

  const handleCapture = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.6 });
      setCapturedPhoto(photo);
    } catch (e) {
      console.error('Capture error:', e);
      Alert.alert('Error', 'Failed to capture photo');
    }
  };

  const submitPunch = async () => {
    if (!capturedPhoto || !selectedEmployee || !punchType) return;
    setIsLoading(true);
    try {
      const fd = new FormData();
      fd.append('employeeId', selectedEmployee._id);
      fd.append('type', punchType);
      fd.append('timestamp', new Date().toISOString());
      fd.append('source', 'MOBILE');
      
      const fileUri = Platform.OS === 'android' ? capturedPhoto.uri : capturedPhoto.uri.replace('file://', '');
      fd.append('photo', {
        uri: fileUri,
        name: `punch_${Date.now()}.jpg`,
        type: 'image/jpeg'
      } as any);

      // Do NOT explicitly set 'Content-Type': 'multipart/form-data' header in Axios React Native,
      // as it overrides the auto-generated multipart boundary string causing upload failures.
      await axios.post(`${API_URL}/attendance/punch`, fd, {
        timeout: 30000
      });

      Alert.alert('Success', `Clocked ${punchType} successfully!`);
      fetchTodayDashboard();
      setShowCamera(false); 
      setPunchType(null); 
      setCapturedPhoto(null); 
      setSelectedEmployee(null);
    } catch (e: any) {
      console.error('Punch error:', e?.response?.data || e?.message || e);
      const errMsg = e?.response?.data?.message || 'Failed to save attendance record.';
      Alert.alert('Error', errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeletePunch = (punchId: string) => {
    Alert.alert('Delete Punch', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try { await axios.delete(`${API_URL}/attendance/punch/${punchId}`); fetchTodayDashboard(); }
          catch { Alert.alert('Error', 'Could not delete punch'); }
        }
      }
    ]);
  };

  const handleEditTime = (punchId: string, timeStr: string, empName: string, type: 'IN'|'OUT') => {
    const d = new Date(timeStr); let h = d.getHours(); const m = d.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM'; h = h % 12; if (h === 0) h = 12;
    setEditPunchId(punchId); setEditPunchTime(d); setEditEmployeeName(empName); setEditPunchType(type);
    setEditHour(h.toString()); setEditMinute(m.toString().padStart(2, '0')); setEditAmPm(ampm);
    setShowTimePicker(true);
  };

  const saveEditedTime = async () => {
    if (!editPunchId) return;
    try {
      let h = parseInt(editHour, 10) || 12; const m = parseInt(editMinute, 10) || 0;
      if (editAmPm === 'PM' && h !== 12) h += 12; if (editAmPm === 'AM' && h === 12) h = 0;
      const nd = new Date(editPunchTime); nd.setHours(h, m, 0, 0);
      await axios.put(`${API_URL}/attendance/punch/${editPunchId}`, { timestamp: nd.toISOString(), source: 'MOBILE' });
      fetchTodayDashboard(); if (activeTab === 'history') fetchHistoryDashboard(selectedDate);
      setShowTimePicker(false); setEditPunchId(null);
    } catch { Alert.alert('Error', 'Could not update time'); }
  };

  const adjustTime = (field: 'hour' | 'minute', dir: 1 | -1) => {
    if (field === 'hour') { let h = parseInt(editHour, 10) + dir; if (h > 12) h = 1; if (h < 1) h = 12; setEditHour(h.toString()); }
    else { let m = parseInt(editMinute, 10) + dir; if (m > 59) m = 0; if (m < 0) m = 59; setEditMinute(m.toString().padStart(2, '0')); }
  };

  // ---- HELPERS ----
  const formatTime = (ts: string) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  const getPhotoUrl = (p: string | null | undefined) => { if (!p) return null; if (p.startsWith('http')) return p; return `${API_URL.replace('/api', '')}${p}`; };
  const getStatusBadge = (emp: DashboardEmployee) => {
    if (!emp.inTime) return { label: 'Absent', color: '#64748B', bg: '#F1F5F9' };
    if (new Date(emp.inTime).getHours() >= LATE_THRESHOLD_HOUR) return { label: 'Late', color: '#D97706', bg: '#FFFBEB' };
    return { label: 'Present', color: '#059669', bg: '#ECFDF5' };
  };
  const renderAvatar = (emp: Employee, size: number = 48) => {
    const uri = avatarCache[emp._id] || emp.profile_picture;
    if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#E2E8F0' }} />;
    const initials = `${emp.first_name?.[0] || ''}${emp.last_name?.[0] || ''}`.toUpperCase();
    return <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}><Text style={[styles.avatarInitials, { fontSize: size * 0.4 }]}>{initials}</Text></View>;
  };
  const getEmployeeStatus = (empId: string): DashboardEmployee | undefined => todayDashboard?.clockedIn.find(e => e._id === empId);

  // ---- HISTORY DATE NAV ----
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekNum = getWeekNumber(selectedDate);
  const weekEnd = addDays(weekStart, 6);
  const navigateWeek = (dir: -1 | 1) => { const ns = addDays(weekStart, dir * 7); setWeekStart(ns); setSelectedDate(ns); };
  const selectDate = (d: Date) => { setSelectedDate(d); const nm = getMonday(d); if (!isSameDay(nm, weekStart)) setWeekStart(nm); };
  const quickFilter = (type: 'today' | 'yesterday' | 'thisWeek' | 'lastWeek') => {
    const now = new Date();
    if (type === 'today') selectDate(now);
    else if (type === 'yesterday') selectDate(addDays(now, -1));
    else if (type === 'thisWeek') selectDate(getMonday(now));
    else selectDate(addDays(getMonday(now), -7));
  };
  const isHistoryToday = isSameDay(selectedDate, today);

  // ---- CAMERA VIEW ----
  if (showCamera) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <StatusBar barStyle="light-content" />
        {capturedPhoto ? (
          <View style={{ flex: 1 }}>
            <Image source={{ uri: capturedPhoto.uri }} style={{ flex: 1, transform: [{ scaleX: cameraFacing === 'front' ? -1 : 1 }] }} />
            <SafeAreaView style={styles.cameraOverlay}>
              <View style={styles.previewHeader}><Text style={styles.previewHeaderText}>Preview Photo</Text></View>
              <View style={styles.previewFooter}>
                <TouchableOpacity style={styles.retakeBtn} onPress={() => setCapturedPhoto(null)} disabled={isLoading}>
                  <Feather name="refresh-ccw" size={20} color="#FFF" /><Text style={styles.retakeBtnText}>Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.usePhotoBtn} onPress={submitPunch} disabled={isLoading}>
                  {isLoading ? <ActivityIndicator color="#FFF" /> : <><Ionicons name="checkmark-circle" size={24} color="#FFF" /><Text style={styles.usePhotoBtnText}>Use Photo</Text></>}
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>
        ) : (
          <CameraView style={{ flex: 1 }} facing={cameraFacing} ref={cameraRef}>
            <SafeAreaView style={styles.cameraOverlay}>
              <View style={styles.cameraHeader}>
                <TouchableOpacity onPress={() => setShowCamera(false)} style={styles.closeCameraBtn}><Feather name="x" size={28} color="#FFF" /></TouchableOpacity>
                <Text style={styles.cameraHeaderText}>Clock {punchType} — {selectedEmployee?.first_name}</Text>
                <TouchableOpacity onPress={() => setCameraFacing(prev => prev === 'front' ? 'back' : 'front')} style={styles.closeCameraBtn}>
                  <Ionicons name="camera-reverse-outline" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
              <View style={styles.cameraFooter}>
                <View style={{ width: 44 }} />
                <TouchableOpacity style={styles.captureBtn} onPress={handleCapture}><View style={styles.captureBtnInner} /></TouchableOpacity>
                <TouchableOpacity onPress={() => setCameraFacing(prev => prev === 'front' ? 'back' : 'front')} style={styles.closeCameraBtn}>
                  <Ionicons name="camera-reverse" size={26} color="#FFF" />
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </CameraView>
        )}
      </View>
    );
  }

  // ---- RENDER LOG ROW (shared between home & history) ----
  const renderLogRow = (emp: DashboardEmployee, allowEdit: boolean) => {
    const badge = getStatusBadge(emp);
    const bioId = emp.employee_no || emp.biometric_id || (emp.sequence ? String(emp.sequence) : null);
    return (
      <View key={emp._id} style={styles.logRow}>
        <View style={styles.logHeader}>
          {renderAvatar(emp, 44)}
          <View style={styles.logNameGroup}>
            <View>
              <Text style={styles.logName} numberOfLines={1}>{emp.first_name} {emp.last_name}</Text>
              {bioId && <Text style={styles.idBadgeText}>Employee No: {bioId}</Text>}
            </View>
            <View style={[styles.logBadge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.logBadgeText, { color: badge.color }]}>{badge.label}</Text>
            </View>
          </View>
        </View>

        {/* Punch Cards Row (IN & OUT) */}
        <View style={styles.punchCardsRow}>
          {/* IN PUNCH CARD */}
          <View style={styles.punchCard}>
            <Text style={[styles.punchCardTitle, { color: '#059669' }]}>CLOCK IN</Text>
            {emp.inPhoto ? (
              <TouchableOpacity onPress={() => setViewImageUrl(getPhotoUrl(emp.inPhoto))}>
                <Image source={{ uri: getPhotoUrl(emp.inPhoto)! }} style={styles.punchSelfie} />
              </TouchableOpacity>
            ) : (
              <View style={styles.punchSelfiePlaceholder}>
                <Feather name="camera" size={24} color="#94A3B8" />
              </View>
            )}
            <View style={styles.punchTimeRow}>
              <Text style={styles.punchTimeText}>{emp.inTime ? formatTime(emp.inTime) : 'Not In'}</Text>
              {allowEdit && emp.inId && (
                <View style={styles.actionBtnGroup}>
                  <TouchableOpacity onPress={() => handleEditTime(emp.inId!, emp.inTime!, emp.first_name, 'IN')} style={{ padding: 4 }}>
                    <Feather name="edit-2" size={13} color="#64748B" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeletePunch(emp.inId!)} style={{ padding: 4 }}>
                    <Feather name="trash-2" size={13} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>

          {/* OUT PUNCH CARD */}
          <View style={styles.punchCard}>
            <Text style={[styles.punchCardTitle, { color: '#DC2626' }]}>CLOCK OUT</Text>
            {emp.outPhoto ? (
              <TouchableOpacity onPress={() => setViewImageUrl(getPhotoUrl(emp.outPhoto))}>
                <Image source={{ uri: getPhotoUrl(emp.outPhoto)! }} style={styles.punchSelfie} />
              </TouchableOpacity>
            ) : (
              <View style={styles.punchSelfiePlaceholder}>
                <Feather name="camera" size={24} color="#94A3B8" />
              </View>
            )}
            <View style={styles.punchTimeRow}>
              <Text style={styles.punchTimeText}>{emp.outTime ? formatTime(emp.outTime) : 'Not Out'}</Text>
              {allowEdit && emp.outId && (
                <View style={styles.actionBtnGroup}>
                  <TouchableOpacity onPress={() => handleEditTime(emp.outId!, emp.outTime!, emp.first_name, 'OUT')} style={{ padding: 4 }}>
                    <Feather name="edit-2" size={13} color="#64748B" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeletePunch(emp.outId!)} style={{ padding: 4 }}>
                    <Feather name="trash-2" size={13} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  // ---- HOME TAB ----
  const renderHome = () => (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[PRIMARY_COLOR]} tintColor={PRIMARY_COLOR} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Rajesh Engineering | Kiosk</Text>
        <Text style={styles.headerDate}>
          {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </Text>
        <Text style={styles.headerTime}>
          {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
        </Text>
      </View>

      {/* Employee Grid */}
      <View style={styles.gridSection}>
        <Text style={styles.sectionLabel}>Select Identity</Text>
        <View style={styles.employeeGrid}>
          {employees.map(emp => {
            const status = getEmployeeStatus(emp._id);
            const isWorking = status && status.inTime && !status.outTime;
            const isDone = status && status.outTime;
            const bioId = emp.employee_no || emp.biometric_id || (emp.sequence ? String(emp.sequence) : null);
            return (
              <TouchableOpacity key={emp._id} style={styles.gridItem} activeOpacity={0.7} onPress={() => handleEmployeeTap(emp)}>
                <View style={styles.gridAvatarWrapper}>
                  {renderAvatar(emp, 56)}
                  {isWorking && <View style={styles.statusDotWorking} />}
                  {isDone && <View style={styles.statusDotDone} />}
                </View>
                <Text style={styles.gridName} numberOfLines={1}>{emp.first_name}</Text>
                {bioId && <Text style={styles.gridBioId}>Employee No: {bioId}</Text>}
                {isWorking && status?.inTime && <Text style={styles.gridStatusIn}>{formatTime(status.inTime)}</Text>}
                {isDone && <Text style={styles.gridStatusDone}>Done</Text>}
                {!isWorking && !isDone && <Text style={styles.gridStatusOut}>Absent</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Stats */}
      {todayDashboard && (
        <View style={styles.statsBar}>
          <View style={styles.statItem}><Text style={styles.statNum}>{todayDashboard.clockedIn.length}</Text><Text style={styles.statLabel}>Present</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}><Text style={styles.statNum}>{todayDashboard.notClockedIn.length}</Text><Text style={styles.statLabel}>Absent</Text></View>
        </View>
      )}

      {/* Attendance Log — Present Only */}
      <Text style={[styles.sectionLabel, { marginTop: 24 }]}>Present Today</Text>
      {todayDashboard && todayDashboard.clockedIn.length > 0 ? (
        todayDashboard.clockedIn.map(emp => renderLogRow(emp, true))
      ) : (
        <View style={styles.emptyState}>
          <Feather name="users" size={24} color="#CBD5E1" />
          <Text style={styles.emptyText}>No one has clocked in yet.</Text>
        </View>
      )}

      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // ---- HISTORY TAB ----
  const histData = historyDashboard;
  const allForDate = histData ? [
    ...histData.clockedIn,
    ...histData.notClockedIn.map(e => ({ ...e, inTime: null, outTime: null, inId: null, outId: null, inPhoto: null, outPhoto: null } as DashboardEmployee))
  ] : [];

  const renderHistory = () => (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[PRIMARY_COLOR]} tintColor={PRIMARY_COLOR} />}
    >
      {/* Week Info */}
      <Text style={styles.weekInfoText}>Week {weekNum} • {formatDateShort(weekStart)} – {formatDateShort(weekEnd)}</Text>

      {/* Date Picker */}
      <View style={styles.datePickerRow}>
        <TouchableOpacity onPress={() => navigateWeek(-1)} style={styles.weekNavBtn}><Feather name="chevron-left" size={22} color="#475569" /></TouchableOpacity>
        {weekDays.map((day, i) => {
          const isSelected = isSameDay(day, selectedDate);
          const isDayToday = isSameDay(day, today);
          return (
            <TouchableOpacity key={i} style={[styles.dayCell, isSelected && styles.dayCellSelected]} onPress={() => selectDate(day)} activeOpacity={0.7}>
              <Text style={[styles.dayLabel, isSelected && styles.dayLabelSelected]}>{DAY_LABELS[i]}</Text>
              <Text style={[styles.dayNum, isSelected && styles.dayNumSelected]}>{day.getDate()}</Text>
              {isDayToday && !isSelected && <View style={styles.todayDot} />}
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity onPress={() => navigateWeek(1)} style={styles.weekNavBtn}><Feather name="chevron-right" size={22} color="#475569" /></TouchableOpacity>
      </View>

      {/* Quick Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickFilters}>
        {[
          { label: 'Today', key: 'today' as const },
          { label: 'Yesterday', key: 'yesterday' as const },
          { label: 'This Week', key: 'thisWeek' as const },
          { label: 'Last Week', key: 'lastWeek' as const },
        ].map(f => (
          <TouchableOpacity key={f.key} style={[styles.filterChip, f.key === 'today' && isHistoryToday && styles.filterChipActive]}
            onPress={() => quickFilter(f.key)}>
            <Text style={[styles.filterChipText, f.key === 'today' && isHistoryToday && styles.filterChipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Stats */}
      {histData && (
        <View style={styles.statsBar}>
          <View style={styles.statItem}><Text style={styles.statNum}>{histData.clockedIn.length}</Text><Text style={styles.statLabel}>Present</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}><Text style={styles.statNum}>{histData.notClockedIn.length}</Text><Text style={styles.statLabel}>Absent</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNum}>{histData.clockedIn.filter(e => e.inTime && new Date(e.inTime).getHours() >= LATE_THRESHOLD_HOUR).length}</Text>
            <Text style={styles.statLabel}>Late</Text>
          </View>
        </View>
      )}

      {/* Log */}
      <Text style={[styles.sectionLabel, { marginTop: 24 }]}>
        Attendance Log — {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
      </Text>

      {allForDate.length === 0 ? (
        <View style={styles.emptyState}><Feather name="calendar" size={24} color="#CBD5E1" /><Text style={styles.emptyText}>No records for this date.</Text></View>
      ) : (
        allForDate.map(emp => renderLogRow(emp, isHistoryToday))
      )}

      <View style={{ height: 100 }} />
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={BG_COLOR} />

      {/* ACTIVE TAB CONTENT */}
      {activeTab === 'home' ? renderHome() : renderHistory()}

      {/* BOTTOM TAB BAR */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('home')} activeOpacity={0.7}>
          <Feather name="home" size={22} color={activeTab === 'home' ? PRIMARY_COLOR : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('history')} activeOpacity={0.7}>
          <Feather name="clock" size={22} color={activeTab === 'history' ? PRIMARY_COLOR : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'history' && styles.tabLabelActive]}>History</Text>
        </TouchableOpacity>
      </View>

      {/* ACTION SHEET */}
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
                    {(selectedEmployee.employee_no || selectedEmployee.biometric_id || selectedEmployee.sequence) && (
                      <Text style={styles.sheetBioIdText}>Employee No: {selectedEmployee.employee_no || selectedEmployee.biometric_id || selectedEmployee.sequence}</Text>
                    )}
                    {(() => {
                      const st = getEmployeeStatus(selectedEmployee._id);
                      if (st && st.inTime && !st.outTime) return <Text style={{color:'#059669',fontWeight:'600',marginTop:2}}>Currently Working</Text>;
                      if (st && st.outTime) return <Text style={{color:'#64748B',fontWeight:'600',marginTop:2}}>Shift Completed</Text>;
                      return <Text style={{color:'#64748B',fontWeight:'600',marginTop:2}}>Not Arrived</Text>;
                    })()}
                  </View>
                </View>
                <View style={styles.sheetActionsStack}>
                  {(() => {
                    const st = getEmployeeStatus(selectedEmployee._id);
                    const working = st && st.inTime && !st.outTime;
                    return working ? (
                      <TouchableOpacity style={[styles.mainActionBtn, { backgroundColor: '#F43F5E' }]} onPress={() => initiatePunch('OUT')}>
                        <Text style={styles.mainActionText}>Clock Out</Text><Feather name="log-out" size={20} color="#FFF" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={[styles.mainActionBtn, { backgroundColor: PRIMARY_COLOR }]} onPress={() => initiatePunch('IN')}>
                        <Text style={styles.mainActionText}>Clock In</Text><Feather name="log-in" size={20} color="#FFF" />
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
          <TouchableOpacity style={styles.closeViewerBtn} onPress={() => setViewImageUrl(null)}><Feather name="x" size={32} color="#FFF" /></TouchableOpacity>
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
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('hour', 1)}><Feather name="chevron-up" size={24} color="#64748B" /></TouchableOpacity>
                  <View style={styles.timeValueBox}><Text style={styles.timeValueText}>{editHour.padStart(2, '0')}</Text></View>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('hour', -1)}><Feather name="chevron-down" size={24} color="#64748B" /></TouchableOpacity>
                </View>
                <Text style={styles.timeSeparator}>:</Text>
                <View style={styles.timeColumn}>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('minute', 1)}><Feather name="chevron-up" size={24} color="#64748B" /></TouchableOpacity>
                  <View style={styles.timeValueBox}><Text style={styles.timeValueText}>{editMinute}</Text></View>
                  <TouchableOpacity style={styles.timeAdjustBtn} onPress={() => adjustTime('minute', -1)}><Feather name="chevron-down" size={24} color="#64748B" /></TouchableOpacity>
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
              <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setShowTimePicker(false)}><Text style={styles.sheetCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={styles.sheetSaveBtn} onPress={saveEditedTime}><Text style={styles.sheetSaveText}>Save Time</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_COLOR },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
  btnPrimary: { backgroundColor: PRIMARY_COLOR, padding: 16, borderRadius: 12, alignItems: 'center' },
  btnPrimaryText: { color: '#FFF', fontSize: 16, fontWeight: '600' },

  // Header
  header: { alignItems: 'center', marginBottom: 36 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: PRIMARY_COLOR, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 8 },
  headerDate: { fontSize: 26, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  headerTime: { fontSize: 16, fontWeight: '500', color: '#64748B' },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },

  // Grid
  gridSection: { marginBottom: 24 },
  employeeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: (SCREEN_WIDTH - 40 - 36) / 4, alignItems: 'center', marginBottom: 8 },
  gridAvatarWrapper: { position: 'relative', marginBottom: 6 },
  statusDotWorking: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#10B981', borderWidth: 2, borderColor: BG_COLOR },
  statusDotDone: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#64748B', borderWidth: 2, borderColor: BG_COLOR },
  gridName: { fontSize: 13, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  gridBioId: { fontSize: 11, fontWeight: '800', color: PRIMARY_COLOR, textAlign: 'center', marginTop: 1 },
  idBadgeText: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 1 },
  sheetBioIdText: { fontSize: 13, fontWeight: '700', color: PRIMARY_COLOR, marginBottom: 2 },
  gridStatusIn: { fontSize: 11, fontWeight: '600', color: '#059669', textAlign: 'center' },
  gridStatusDone: { fontSize: 11, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  gridStatusOut: { fontSize: 11, fontWeight: '600', color: '#CBD5E1', textAlign: 'center' },

  // Stats
  statsBar: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 20, padding: 16, alignItems: 'center', justifyContent: 'space-around' },
  statItem: { alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  statLabel: { fontSize: 12, fontWeight: '500', color: '#64748B', marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: '#F1F5F9' },

  // Log Rows & Punch Cards
  logRow: { backgroundColor: '#FFF', padding: 16, borderRadius: 20, marginBottom: 14 },
  logHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  logNameGroup: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  logBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 },
  logBadgeText: { fontSize: 11, fontWeight: '700' },
  punchCardsRow: { flexDirection: 'row', gap: 12 },
  punchCard: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 14, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  punchCardTitle: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginBottom: 8 },
  punchSelfie: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#E2E8F0', transform: [{ scaleX: -1 }] },
  punchSelfiePlaceholder: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center' },
  punchTimeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  punchTimeText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  actionBtnGroup: { flexDirection: 'row', gap: 4 },
  emptyState: { alignItems: 'center', paddingVertical: 32, backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#F1F5F9', borderStyle: 'dashed' },
  emptyText: { color: '#94A3B8', fontSize: 14, fontWeight: '500', marginTop: 8 },

  // History date nav
  weekInfoText: { fontSize: 14, fontWeight: '600', color: '#475569', textAlign: 'center', marginBottom: 16 },
  datePickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16, gap: 4 },
  weekNavBtn: { padding: 8 },
  dayCell: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 14, minWidth: 40 },
  dayCellSelected: { backgroundColor: PRIMARY_COLOR },
  dayLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', marginBottom: 4 },
  dayLabelSelected: { color: 'rgba(255,255,255,0.8)' },
  dayNum: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  dayNumSelected: { color: '#FFF' },
  todayDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: PRIMARY_COLOR, marginTop: 4 },
  quickFilters: { gap: 10, marginBottom: 20, paddingHorizontal: 4 },
  filterChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 100, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E2E8F0' },
  filterChipActive: { backgroundColor: PRIMARY_COLOR, borderColor: PRIMARY_COLOR },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFF' },

  // Avatars
  avatarFallback: { backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center' },
  avatarInitials: { fontWeight: '700', color: '#475569' },

  // Tab Bar
  tabBar: {
    flexDirection: 'row', backgroundColor: '#FFF',
    borderTopWidth: 1, borderTopColor: '#F1F5F9',
    paddingBottom: Platform.OS === 'ios' ? 24 : 12, paddingTop: 12,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 4 },
  tabLabel: { fontSize: 12, fontWeight: '600', color: '#94A3B8' },
  tabLabelActive: { color: PRIMARY_COLOR },

  // Bottom Sheet / Action Sheet
  mainActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, borderRadius: 100, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 8 },
  mainActionText: { fontSize: 18, fontWeight: '700', color: '#FFF' },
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
  cameraFooter: { paddingBottom: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 },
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
  fullScreenImage: { width: '100%', height: '80%', transform: [{ scaleX: -1 }] },
  selfieLarge: { width: 72, height: 72, backgroundColor: '#E2E8F0', transform: [{ scaleX: -1 }] },
});
