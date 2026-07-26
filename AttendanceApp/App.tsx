import { useState, useRef, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, SafeAreaView,
  ActivityIndicator, Alert, Modal, Image, ScrollView,
  StatusBar, Dimensions, FlatList, Platform
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import axios from 'axios';
import { Feather, Ionicons } from '@expo/vector-icons';

const API_URL = 'https://master-business-os.onrender.com/api';
const PRIMARY_COLOR = '#1C47C5';
const BG_COLOR = '#F6F8FC';
const SCREEN_WIDTH = Dimensions.get('window').width;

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

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  // Lazy avatar cache: { employeeId: base64DataUri }
  const [avatarCache, setAvatarCache] = useState<Record<string, string>>({});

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
  
  // Custom JS Time Picker State
  const [editHour, setEditHour] = useState('12');
  const [editMinute, setEditMinute] = useState('00');
  const [editAmPm, setEditAmPm] = useState<'AM' | 'PM'>('AM');

  useEffect(() => {
    fetchEmployees();
    fetchDashboard();

    const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    const dashInterval = setInterval(fetchDashboard, 30000);
    return () => {
      clearInterval(timeInterval);
      clearInterval(dashInterval);
    };
  }, []);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_URL}/attendance/kiosk-employees`);
      setEmployees(response.data);
      // Lazy-load avatars in background after list renders
      loadAvatars(response.data);
    } catch (error) {
      console.error('Failed to fetch employees', error);
    }
  };

  // Load avatars one-by-one in background (non-blocking)
  const loadAvatars = async (empList: Employee[]) => {
    for (const emp of empList) {
      try {
        const res = await axios.get(`${API_URL}/attendance/kiosk-avatar/${emp._id}`);
        if (res.data?.avatar) {
          setAvatarCache(prev => ({ ...prev, [emp._id]: res.data.avatar }));
        }
      } catch {
        // Silently skip failed avatars — initials will show
      }
    }
  };

  const fetchDashboard = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await axios.get(`${API_URL}/attendance/kiosk-dashboard?date=${today}`);
      setDashboard(response.data);
    } catch (error) {
      console.error('Failed to fetch dashboard', error);
    }
  };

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

  // ---- ATTENDANCE LOGIC ----

  const handleEmployeeTap = (employee: Employee) => {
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
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.5 });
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
        uri: capturedPhoto.uri,
        name: `photo.jpg`,
        type: 'image/jpeg'
      } as any);

      await axios.post(`${API_URL}/attendance/punch`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      fetchDashboard();
      setShowCamera(false);
      setPunchType(null);
      setCapturedPhoto(null);
      setSelectedEmployee(null); 
    } catch (error) {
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
          } catch (e) {
            Alert.alert('Error', 'Could not delete punch');
          }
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

      await axios.put(`${API_URL}/attendance/punch/${editPunchId}`, {
        timestamp: newDate.toISOString()
      });
      fetchDashboard();
      setShowTimePicker(false);
      setEditPunchId(null);
    } catch (e) {
      Alert.alert('Error', 'Could not update time');
    }
  };

  const adjustTime = (field: 'hour' | 'minute', direction: 1 | -1) => {
    if (field === 'hour') {
      let h = parseInt(editHour, 10) + direction;
      if (h > 12) h = 1;
      if (h < 1) h = 12;
      setEditHour(h.toString());
    } else {
      let m = parseInt(editMinute, 10) + direction;
      if (m > 59) m = 0;
      if (m < 0) m = 59;
      setEditMinute(m.toString().padStart(2, '0'));
    }
  };

  // ---- HELPERS ----
  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const getPhotoUrl = (photoPath: string | null | undefined) => {
    if (!photoPath) return null;
    if (photoPath.startsWith('http')) return photoPath;
    return `${API_URL.replace('/api', '')}${photoPath}`;
  };

  const renderAvatar = (employee: Employee, size: number = 48) => {
    // Check lazy-loaded avatar cache first, then fallback to profile_picture field
    const avatarUri = avatarCache[employee._id] || employee.profile_picture;
    if (avatarUri) {
      return (
        <Image
          source={{ uri: avatarUri }}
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

  const getEmployeeStatus = (empId: string): DashboardEmployee | undefined => {
    return dashboard?.clockedIn.find(e => e._id === empId);
  };

  // ---- VIEWS ----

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
                 <TouchableOpacity 
                   style={styles.retakeBtn} 
                   onPress={() => setCapturedPhoto(null)}
                   disabled={isLoading}
                 >
                   <Feather name="refresh-ccw" size={20} color="#FFF" />
                   <Text style={styles.retakeBtnText}>Retake Photo</Text>
                 </TouchableOpacity>

                 <TouchableOpacity 
                   style={styles.usePhotoBtn} 
                   onPress={submitPunch}
                   disabled={isLoading}
                 >
                   {isLoading ? (
                     <ActivityIndicator color="#FFF" />
                   ) : (
                     <>
                       <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                       <Text style={styles.usePhotoBtnText}>Use Photo</Text>
                     </>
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
                 <Text style={styles.cameraHeaderText}>
                   Clocking {punchType} for {selectedEmployee?.first_name}
                 </Text>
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

        {/* EMPLOYEE GRID */}
        <View style={styles.gridSection}>
          <Text style={styles.sectionLabel}>Select Identity</Text>
          <View style={styles.employeeGrid}>
            {employees.map(emp => {
              const status = getEmployeeStatus(emp._id);
              const isWorking = status && status.inTime && !status.outTime;
              const isDone = status && status.outTime;
              return (
                <TouchableOpacity 
                  key={emp._id} 
                  style={styles.gridItem} 
                  activeOpacity={0.7}
                  onPress={() => handleEmployeeTap(emp)}
                >
                  <View style={styles.gridAvatarWrapper}>
                    {renderAvatar(emp, 56)}
                    {isWorking && <View style={styles.statusDotWorking} />}
                    {isDone && <View style={styles.statusDotDone} />}
                  </View>
                  <Text style={styles.gridName} numberOfLines={1}>{emp.first_name}</Text>
                  {isWorking && status?.inTime && (
                    <Text style={styles.gridStatusIn}>{formatTime(status.inTime)}</Text>
                  )}
                  {isDone && <Text style={styles.gridStatusDone}>Done</Text>}
                  {!isWorking && !isDone && <Text style={styles.gridStatusOut}>Absent</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* RECENT ACTIVITY */}
        {dashboard && dashboard.clockedIn.length > 0 && (
          <View style={styles.activitySection}>
            <View style={styles.activityHeader}>
              <Text style={styles.sectionLabel}>Recent Activity</Text>
              <View style={styles.compactStatsRow}>
                <View style={styles.compactStat}>
                  <Text style={styles.compactStatVal}>{dashboard.clockedIn.length}</Text>
                  <Text style={styles.compactStatLabel}>Present</Text>
                </View>
              </View>
            </View>

            {dashboard.clockedIn.slice(0).reverse().map(emp => (
              <View key={emp._id} style={styles.activityRow}>
                {renderAvatar(emp, 40)}
                <View style={styles.activityInfo}>
                  <Text style={styles.activityName}>{emp.first_name} {emp.last_name}</Text>
                  <View style={styles.activityTimes}>
                    
                    {/* IN TIME BLOCK */}
                    <View style={styles.timePill}>
                      <Text style={styles.timePillLabel}>IN</Text>
                      {emp.inPhoto && (
                        <TouchableOpacity onPress={() => setViewImageUrl(getPhotoUrl(emp.inPhoto))}>
                          <Image source={{ uri: getPhotoUrl(emp.inPhoto)! }} style={styles.tinySelfie} />
                        </TouchableOpacity>
                      )}
                      <Text style={styles.timePillValue}>{emp.inTime ? formatTime(emp.inTime) : '--'}</Text>
                      {emp.inId && (
                        <TouchableOpacity 
                          style={styles.editIconBtn}
                          onPress={() => handleEditTime(emp.inId!, emp.inTime!, emp.first_name, 'IN')}
                        >
                          <Feather name="edit-2" size={14} color="#94A3B8" />
                        </TouchableOpacity>
                      )}
                      {emp.inId && (
                        <TouchableOpacity 
                          style={styles.deleteIconBtn}
                          onPress={() => handleDeletePunch(emp.inId!)}
                        >
                          <Feather name="trash-2" size={14} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* OUT TIME BLOCK */}
                    {emp.outTime && (
                      <View style={[styles.timePill, { backgroundColor: '#FFF1F2', borderColor: '#FFE4E6' }]}>
                        <Text style={[styles.timePillLabel, { color: '#BE123C' }]}>OUT</Text>
                        {emp.outPhoto && (
                          <TouchableOpacity onPress={() => setViewImageUrl(getPhotoUrl(emp.outPhoto))}>
                            <Image source={{ uri: getPhotoUrl(emp.outPhoto)! }} style={styles.tinySelfie} />
                          </TouchableOpacity>
                        )}
                        <Text style={styles.timePillValue}>{formatTime(emp.outTime)}</Text>
                        {emp.outId && (
                          <TouchableOpacity 
                            style={styles.editIconBtn}
                            onPress={() => handleEditTime(emp.outId!, emp.outTime!, emp.first_name, 'OUT')}
                          >
                            <Feather name="edit-2" size={14} color="#94A3B8" />
                          </TouchableOpacity>
                        )}
                        {emp.outId && (
                          <TouchableOpacity 
                            style={styles.deleteIconBtn}
                            onPress={() => handleDeletePunch(emp.outId!)}
                          >
                            <Feather name="trash-2" size={14} color="#EF4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                </View>
              </View>
            ))}
          </View>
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
                      if (st && st.inTime && !st.outTime) return <Text style={{color: '#059669', fontWeight: '600'}}>Currently Working</Text>;
                      if (st && st.outTime) return <Text style={{color: '#64748B', fontWeight: '600'}}>Shift Completed</Text>;
                      return <Text style={{color: '#64748B', fontWeight: '600'}}>Not Arrived</Text>;
                    })()}
                  </View>
                </View>

                <View style={styles.sheetActionsStack}>
                  {(() => {
                    const st = getEmployeeStatus(selectedEmployee._id);
                    const isWorking = st && st.inTime && !st.outTime;
                    
                    if (isWorking) {
                      return (
                        <TouchableOpacity style={[styles.mainActionBtn, { backgroundColor: '#F43F5E' }]} onPress={() => initiatePunch('OUT')}>
                          <Text style={styles.mainActionText}>Clock Out</Text>
                          <Feather name="log-out" size={20} color="#FFF" />
                        </TouchableOpacity>
                      );
                    } else {
                      return (
                        <TouchableOpacity style={[styles.mainActionBtn, { backgroundColor: PRIMARY_COLOR }]} onPress={() => initiatePunch('IN')}>
                          <Text style={styles.mainActionText}>Clock In</Text>
                          <Feather name="log-in" size={20} color="#FFF" />
                        </TouchableOpacity>
                      );
                    }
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

      {/* IMAGE VIEWER MODAL */}
      <Modal visible={!!viewImageUrl} transparent animationType="fade">
        <View style={styles.imageViewerOverlay}>
          <TouchableOpacity style={styles.closeViewerBtn} onPress={() => setViewImageUrl(null)}>
            <Feather name="x" size={32} color="#FFF" />
          </TouchableOpacity>
          {viewImageUrl && (
            <Image source={{ uri: viewImageUrl }} style={styles.fullScreenImage} resizeMode="contain" />
          )}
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
                
                {/* HOUR */}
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

                {/* MINUTE */}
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

                {/* AM / PM */}
                <View style={styles.ampmColumn}>
                  <TouchableOpacity 
                    style={[styles.ampmBtn, editAmPm === 'AM' && styles.ampmBtnActive]}
                    onPress={() => setEditAmPm('AM')}
                  >
                    <Text style={[styles.ampmText, editAmPm === 'AM' && styles.ampmTextActive]}>AM</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.ampmBtn, editAmPm === 'PM' && styles.ampmBtnActive]}
                    onPress={() => setEditAmPm('PM')}
                  >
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
  container: {
    flex: 1,
    backgroundColor: BG_COLOR,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 40, 
    paddingBottom: 60,
  },
  btnPrimary: {
    backgroundColor: PRIMARY_COLOR,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Header
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: PRIMARY_COLOR,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  headerDate: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  headerTime: {
    fontSize: 16,
    fontWeight: '500',
    color: '#64748B',
  },

  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 16,
  },

  // Grid Section
  gridSection: {
    marginBottom: 32,
  },
  employeeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridItem: {
    width: (SCREEN_WIDTH - 40 - 36) / 4, // 4 columns with gaps
    alignItems: 'center',
    marginBottom: 8,
  },
  gridAvatarWrapper: {
    position: 'relative',
    marginBottom: 6,
  },
  statusDotWorking: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: BG_COLOR,
  },
  statusDotDone: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#64748B',
    borderWidth: 2,
    borderColor: BG_COLOR,
  },
  gridName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  gridStatusIn: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
    textAlign: 'center',
  },
  gridStatusDone: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
  gridStatusOut: {
    fontSize: 11,
    fontWeight: '600',
    color: '#CBD5E1',
    textAlign: 'center',
  },

  // Activity Section 
  activitySection: {
    marginBottom: 40,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  compactStatsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  compactStat: {
    alignItems: 'flex-end',
  },
  compactStatVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  compactStatLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    gap: 14,
  },
  activityInfo: {
    flex: 1,
  },
  activityName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 10,
  },
  activityTimes: {
    gap: 8,
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 8,
  },
  timePillLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    width: 28,
  },
  tinySelfie: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  timePillValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  editIconBtn: {
    padding: 6,
  },
  deleteIconBtn: {
    padding: 6,
  },

  // Main Action Btn
  mainActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 100,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  mainActionText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Avatar Utils
  avatarFallback: {
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    fontWeight: '700',
    color: '#475569',
  },

  // Bottom Sheet (Action & Time Edit)
  bottomSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  sheetProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 32,
  },
  sheetProfileInfo: {
    flex: 1,
  },
  sheetName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  sheetActionsStack: {
    gap: 16,
  },

  // Edit Time specific sheet styles
  sheetHeader: {
    marginBottom: 24,
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetSub: {
    fontSize: 15,
    color: '#64748B',
    marginTop: 4,
  },
  pickerContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  customTimePicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  timeColumn: {
    alignItems: 'center',
  },
  timeAdjustBtn: {
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  timeValueBox: {
    marginVertical: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    minWidth: 70,
    alignItems: 'center',
  },
  timeValueText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0F172A',
  },
  timeSeparator: {
    fontSize: 32,
    fontWeight: '700',
    color: '#94A3B8',
    marginBottom: 8,
  },
  ampmColumn: {
    gap: 12,
    marginLeft: 8,
  },
  ampmBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  ampmBtnActive: {
    backgroundColor: PRIMARY_COLOR,
  },
  ampmText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  ampmTextActive: {
    color: '#FFFFFF',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 16,
  },
  sheetCancelBtn: {
    flex: 1,
    paddingVertical: 16,
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    alignItems: 'center',
  },
  sheetCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#475569',
  },
  sheetSaveBtn: {
    flex: 1,
    paddingVertical: 16,
    backgroundColor: PRIMARY_COLOR,
    borderRadius: 16,
    alignItems: 'center',
  },
  sheetSaveText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Camera Overlay
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  cameraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
  },
  closeCameraBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraHeaderText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cameraFooter: {
    paddingBottom: 60,
    alignItems: 'center',
  },
  captureBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF',
  },

  // Photo Preview
  previewHeader: {
    padding: 24,
    alignItems: 'center',
  },
  previewHeaderText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  previewFooter: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingBottom: 60,
    gap: 16,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 18,
    borderRadius: 16,
  },
  retakeBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  usePhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981', 
    paddingVertical: 18,
    borderRadius: 16,
  },
  usePhotoBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },

  // Image Viewer
  imageViewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeViewerBtn: {
    position: 'absolute',
    top: 40,
    right: 20,
    padding: 12,
    zIndex: 10,
  },
  fullScreenImage: {
    width: '100%',
    height: '80%',
  }
});
