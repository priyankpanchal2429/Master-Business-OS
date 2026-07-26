import { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, SafeAreaView,
  ActivityIndicator, Alert, Modal, FlatList, Image, ScrollView
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import axios from 'axios';

// IMPORTANT: Change this to your backend server's local IP address when running on a real device
const API_URL = 'https://master-business-os.onrender.com/api';

type Employee = {
  _id: string;
  first_name: string;
  last_name: string;
  profile_picture?: string;
};

type DashboardEmployee = Employee & {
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
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  // Camera State
  const [showCamera, setShowCamera] = useState(false);
  const [punchType, setPunchType] = useState<'IN' | 'OUT' | null>(null);
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    fetchEmployees();
    fetchDashboard();

    // Auto-refresh dashboard every 30 seconds
    const interval = setInterval(fetchDashboard, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_URL}/attendance/kiosk-employees`);
      setEmployees(response.data);
    } catch (error) {
      console.error('Failed to fetch employees', error);
      Alert.alert('Error', 'Could not load employee list.');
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

  if (!permission) return <View />;

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={{ textAlign: 'center', marginBottom: 20, color: '#555' }}>
          We need your permission to show the camera
        </Text>
        <TouchableOpacity style={styles.btnPrimary} onPress={requestPermission}>
          <Text style={styles.btnText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Confirmation dialog before opening camera
  const handlePunchRequest = (type: 'IN' | 'OUT') => {
    if (!selectedEmployee) {
      Alert.alert('Selection Required', 'Please select your name first.');
      return;
    }
    const name = `${selectedEmployee.first_name} ${selectedEmployee.last_name}`;
    Alert.alert(
      `Confirm Clock ${type}`,
      `Are you sure you want to Clock ${type} as ${name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes',
          onPress: () => {
            setPunchType(type);
            setShowCamera(true);
          }
        }
      ]
    );
  };

  const takePhotoAndSubmit = async () => {
    if (!cameraRef.current || !selectedEmployee || !punchType) return;

    setIsLoading(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.5 });
      if (!photo) throw new Error('Failed to take photo');

      const formData = new FormData();
      formData.append('employeeId', selectedEmployee._id);
      formData.append('type', punchType);
      formData.append('timestamp', new Date().toISOString());
      formData.append('photo', {
        uri: photo.uri,
        name: `photo.jpg`,
        type: 'image/jpeg'
      } as any);

      await axios.post(`${API_URL}/attendance/punch`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      Alert.alert('Success', `Clocked ${punchType} successfully!`);

      // Refresh dashboard after punch
      fetchDashboard();

      setShowCamera(false);
      setPunchType(null);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to save attendance record.');
    } finally {
      setIsLoading(false);
    }
  };

  // Format timestamp to readable time
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  // Build photo URL from backend path
  const getPhotoUrl = (photoPath: string | null | undefined) => {
    if (!photoPath) return null;
    if (photoPath.startsWith('http')) return photoPath;
    return `${API_URL.replace('/api', '')}${photoPath}`;
  };

  // Render employee avatar (profile picture or initials fallback)
  const renderAvatar = (employee: Employee, size: number = 40) => {
    if (employee.profile_picture) {
      return (
        <Image
          source={{ uri: employee.profile_picture }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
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

  // ---------------- CAMERA VIEW ----------------
  if (showCamera) {
    return (
      <View style={styles.container}>
        <CameraView style={styles.camera} facing="front" ref={cameraRef}>
          <View style={styles.cameraOverlay}>
            {isLoading ? (
              <ActivityIndicator size="large" color="#ffffff" />
            ) : (
              <TouchableOpacity style={styles.captureBtn} onPress={takePhotoAndSubmit}>
                <Text style={styles.captureBtnText}>📸 Capture & {punchType}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setShowCamera(false)}
              disabled={isLoading}
            >
              <Text style={styles.btnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </CameraView>
      </View>
    );
  }

  // ---------------- MAIN VIEW ----------------
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Attendance Kiosk</Text>
          <Text style={styles.subtitle}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </Text>
        </View>

        {/* Punch Card */}
        <View style={styles.card}>
          <Text style={styles.label}>Who are you?</Text>
          <TouchableOpacity style={styles.dropdownBtn} onPress={() => setShowEmployeeModal(true)}>
            <View style={styles.dropdownInner}>
              {selectedEmployee && renderAvatar(selectedEmployee, 32)}
              <Text style={styles.dropdownText}>
                {selectedEmployee ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` : 'Select Employee...'}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.btnIn]}
              onPress={() => handlePunchRequest('IN')}
            >
              <Text style={styles.btnText}>⏰ Clock IN</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.btnOut]}
              onPress={() => handlePunchRequest('OUT')}
            >
              <Text style={styles.btnText}>🚪 Clock OUT</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ==================== DASHBOARD ==================== */}
        {dashboard && (
          <View style={styles.dashboardContainer}>

            {/* Clocked In Section */}
            <View style={styles.dashSection}>
              <View style={styles.dashSectionHeader}>
                <Text style={styles.dashSectionTitle}>✅ Clocked In</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{dashboard.clockedIn.length}</Text>
                </View>
              </View>

              {dashboard.clockedIn.length === 0 ? (
                <Text style={styles.emptyText}>No one has clocked in yet.</Text>
              ) : (
                dashboard.clockedIn.map((emp) => (
                  <View key={emp._id} style={styles.dashCard}>
                    <View style={styles.dashCardHeader}>
                      {renderAvatar(emp, 36)}
                      <View style={styles.dashCardInfo}>
                        <Text style={styles.dashCardName}>{emp.first_name} {emp.last_name}</Text>
                        <View style={styles.dashCardTimes}>
                          <Text style={styles.timeIn}>IN: {emp.inTime ? formatTime(emp.inTime) : '—'}</Text>
                          {emp.outTime && <Text style={styles.timeOut}>OUT: {formatTime(emp.outTime)}</Text>}
                        </View>
                      </View>
                    </View>

                    {/* Selfie Photos */}
                    <View style={styles.photoRow}>
                      {emp.inPhoto && (
                        <View style={styles.photoContainer}>
                          <Text style={styles.photoLabel}>Clock In</Text>
                          <Image
                            source={{ uri: getPhotoUrl(emp.inPhoto)! }}
                            style={styles.selfiePhoto}
                          />
                        </View>
                      )}
                      {emp.outPhoto && (
                        <View style={styles.photoContainer}>
                          <Text style={styles.photoLabel}>Clock Out</Text>
                          <Image
                            source={{ uri: getPhotoUrl(emp.outPhoto)! }}
                            style={styles.selfiePhoto}
                          />
                        </View>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Not Clocked In Section */}
            <View style={styles.dashSection}>
              <View style={styles.dashSectionHeader}>
                <Text style={[styles.dashSectionTitle, { color: '#999' }]}>⏳ Not Clocked In</Text>
                <View style={[styles.countBadge, { backgroundColor: '#f0f0f0' }]}>
                  <Text style={[styles.countBadgeText, { color: '#999' }]}>{dashboard.notClockedIn.length}</Text>
                </View>
              </View>

              {dashboard.notClockedIn.length === 0 ? (
                <Text style={styles.emptyText}>Everyone has clocked in! 🎉</Text>
              ) : (
                <View style={styles.notClockedGrid}>
                  {dashboard.notClockedIn.map((emp) => (
                    <View key={emp._id} style={styles.notClockedItem}>
                      <View style={{ opacity: 0.4 }}>
                        {renderAvatar(emp, 32)}
                      </View>
                      <Text style={styles.notClockedName}>{emp.first_name}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

      </ScrollView>

      {/* Employee Selection Modal */}
      <Modal visible={showEmployeeModal} animationType="slide">
        <SafeAreaView style={styles.container}>
          <Text style={[styles.title, { padding: 20 }]}>Select Employee</Text>
          <FlatList
            data={employees}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.employeeListItem}
                onPress={() => {
                  setSelectedEmployee(item);
                  setShowEmployeeModal(false);
                }}
              >
                <View style={styles.employeeRow}>
                  {renderAvatar(item, 44)}
                  <Text style={styles.employeeListText}>{item.first_name} {item.last_name}</Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={{ padding: 20, textAlign: 'center' }}>No employees found.</Text>}
          />
          <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setShowEmployeeModal(false)}>
            <Text style={styles.btnText}>Close</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    paddingVertical: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    marginTop: 4,
  },
  card: {
    backgroundColor: 'white',
    marginHorizontal: 20,
    padding: 24,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  dropdownBtn: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 12,
    borderRadius: 10,
    marginBottom: 24,
  },
  dropdownInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dropdownText: {
    fontSize: 17,
    color: '#333',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    padding: 18,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnIn: {
    backgroundColor: '#4CAF50',
  },
  btnOut: {
    backgroundColor: '#F44336',
  },
  btnPrimary: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    marginHorizontal: 20,
    alignItems: 'center',
  },
  btnText: {
    color: 'white',
    fontSize: 17,
    fontWeight: 'bold',
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 40,
  },
  captureBtn: {
    backgroundColor: '#2196F3',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 30,
    marginBottom: 20,
  },
  captureBtnText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  cancelBtn: {
    backgroundColor: '#333',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  // Avatar
  avatarFallback: {
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    fontWeight: 'bold',
    color: '#555',
  },
  // Employee list modal
  employeeListItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  employeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  employeeListText: {
    fontSize: 18,
  },
  cancelModalBtn: {
    backgroundColor: '#F44336',
    padding: 18,
    alignItems: 'center',
    margin: 20,
    borderRadius: 10,
  },
  // Dashboard
  dashboardContainer: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  dashSection: {
    marginBottom: 20,
  },
  dashSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  dashSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  countBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  emptyText: {
    color: '#aaa',
    fontStyle: 'italic',
    fontSize: 14,
    paddingVertical: 8,
  },
  dashCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  dashCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dashCardInfo: {
    flex: 1,
  },
  dashCardName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  dashCardTimes: {
    flexDirection: 'row',
    gap: 16,
  },
  timeIn: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '600',
  },
  timeOut: {
    fontSize: 13,
    color: '#F44336',
    fontWeight: '600',
  },
  photoRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  photoContainer: {
    alignItems: 'center',
  },
  photoLabel: {
    fontSize: 10,
    color: '#999',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  selfiePhoto: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  // Not Clocked In
  notClockedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  notClockedItem: {
    alignItems: 'center',
    gap: 4,
    width: 70,
  },
  notClockedName: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
  },
});
