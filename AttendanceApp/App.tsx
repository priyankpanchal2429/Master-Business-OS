import { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, SafeAreaView,
  ActivityIndicator, Alert, Modal, FlatList, Image
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import axios from 'axios';

// IMPORTANT: Change this to your backend server's local IP address when running on a real device
// e.g., 'http://192.168.1.100:5001/api'
const API_URL = 'https://master-business-os.onrender.com/api';

type Employee = {
  _id: string;
  first_name: string;
  last_name: string;
  profile_picture?: string;
};

type AttendanceLog = {
  _id: string;
  type: 'IN' | 'OUT';
  timestamp: string;
};

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [todayLogs, setTodayLogs] = useState<AttendanceLog[]>([]);

  // Camera State
  const [showCamera, setShowCamera] = useState(false);
  const [punchType, setPunchType] = useState<'IN' | 'OUT' | null>(null);
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    fetchEmployees();
  }, []);

  // Fetch today's logs whenever selected employee changes
  useEffect(() => {
    if (selectedEmployee) {
      fetchTodayLogs(selectedEmployee._id);
    } else {
      setTodayLogs([]);
    }
  }, [selectedEmployee]);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_URL}/attendance/kiosk-employees`);
      setEmployees(response.data);
    } catch (error) {
      console.error('Failed to fetch employees', error);
      Alert.alert('Error', 'Could not load employee list. Make sure backend is running and API_URL is correct.');
    }
  };

  const fetchTodayLogs = async (employeeId: string) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await axios.get(`${API_URL}/attendance/kiosk-logs?employeeId=${employeeId}&date=${today}`);
      setTodayLogs(response.data);
    } catch (error) {
      console.error('Failed to fetch today logs', error);
    }
  };

  if (!permission) {
    return <View />;
  }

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

      // Prepare form data
      const formData = new FormData();
      formData.append('employeeId', selectedEmployee._id);
      formData.append('type', punchType);
      formData.append('timestamp', new Date().toISOString());

      // Append the image file
      formData.append('photo', {
        uri: photo.uri,
        name: `photo.jpg`,
        type: 'image/jpeg'
      } as any);

      // Send to Backend
      await axios.post(`${API_URL}/attendance/punch`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      Alert.alert('Success', `Clocked ${punchType} successfully!`);

      // Refresh today's logs after successful punch
      fetchTodayLogs(selectedEmployee._id);

      // Reset camera state (keep employee selected so logs are visible)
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

  // Render employee avatar (photo or initials fallback)
  const renderAvatar = (employee: Employee, size: number = 40) => {
    if (employee.profile_picture) {
      const photoUrl = employee.profile_picture.startsWith('http')
        ? employee.profile_picture
        : `${API_URL.replace('/api', '')}${employee.profile_picture}`;
      return (
        <Image
          source={{ uri: photoUrl }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      );
    }
    // Fallback: initials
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

  // ---------------- KIOSK IDLE VIEW ----------------
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Company Attendance Kiosk</Text>
        <Text style={styles.subtitle}>{new Date().toLocaleDateString()}</Text>
      </View>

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

      {/* Today's Attendance Log */}
      {selectedEmployee && (
        <View style={styles.logCard}>
          <Text style={styles.logTitle}>Today's Log — {selectedEmployee.first_name}</Text>
          {todayLogs.length === 0 ? (
            <Text style={styles.logEmpty}>No punches recorded today.</Text>
          ) : (
            todayLogs.map((log) => (
              <View key={log._id} style={styles.logRow}>
                <View style={[styles.logBadge, log.type === 'IN' ? styles.logBadgeIn : styles.logBadgeOut]}>
                  <Text style={styles.logBadgeText}>{log.type}</Text>
                </View>
                <Text style={styles.logTime}>{formatTime(log.timestamp)}</Text>
              </View>
            ))
          )}
        </View>
      )}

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
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginTop: 5,
  },
  card: {
    backgroundColor: 'white',
    marginHorizontal: 20,
    padding: 30,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  dropdownBtn: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 12,
    borderRadius: 8,
    marginBottom: 30,
  },
  dropdownInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dropdownText: {
    fontSize: 18,
    color: '#333',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionBtn: {
    flex: 1,
    padding: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnIn: {
    backgroundColor: '#4CAF50',
    marginRight: 10,
  },
  btnOut: {
    backgroundColor: '#F44336',
    marginLeft: 10,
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
    fontSize: 18,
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
  // Employee list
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
    padding: 20,
    alignItems: 'center',
    margin: 20,
    borderRadius: 8,
  },
  // Today's Log
  logCard: {
    backgroundColor: 'white',
    marginHorizontal: 20,
    marginTop: 20,
    padding: 20,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  logTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  logEmpty: {
    color: '#999',
    fontStyle: 'italic',
    fontSize: 14,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  logBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 50,
    alignItems: 'center',
  },
  logBadgeIn: {
    backgroundColor: '#E8F5E9',
  },
  logBadgeOut: {
    backgroundColor: '#FFEBEE',
  },
  logBadgeText: {
    fontWeight: 'bold',
    fontSize: 13,
  },
  logTime: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
});
