// Camera Modal - Asset capture with geo-tagging for loan verification
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Dimensions,
  SafeAreaView,
  StatusBar
} from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useCamera } from '../../hooks/useCamera';
import { useLocation } from '../../hooks/useLocation';
import { useAI } from '../../services/aiValidationService';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function CameraModal() {
  const router = useRouter();
  const [flashMode, setFlashMode] = useState<'off' | 'on'>('off');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [locationInfo, setLocationInfo] = useState<string>('');
  
  const { 
    permission: cameraPermission, 
    requestPermission: requestCameraPermission,
    locationPermission,
    requestLocationPermission,
    capturePhoto,
    cameraRef,
    setCameraRef
  } = useCamera();

  const { getCurrentLocation, getAddressFromCoords } = useLocation();
  const { validateAsset } = useAI();

  useEffect(() => {
    initializeCamera();
    getCurrentLocationInfo();
  }, []);

  const initializeCamera = async () => {
    if (!cameraPermission?.granted) {
      const granted = await requestCameraPermission();
      if (!granted) {
        Alert.alert(
          'Camera Permission Required',
          'This app needs camera access to capture asset photos for loan verification.',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => router.back() },
            { text: 'Enable Camera', onPress: () => requestCameraPermission() }
          ]
        );
      }
    }
  };

  const getCurrentLocationInfo = async () => {
    try {
      const location = await getCurrentLocation();
      if (location) {
        const address = await getAddressFromCoords(
          location.coords.latitude,
          location.coords.longitude
        );
        setLocationInfo(`${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)} • ${address}`);
      }
    } catch (error) {
      console.error('Error getting location:', error);
      setLocationInfo('Location unavailable');
    }
  };

  const handleCapture = async () => {
    if (!cameraRef) {
      Alert.alert('Error', 'Camera not ready');
      return;
    }

    if (locationPermission !== 'granted') {
      const granted = await requestLocationPermission();
      if (!granted) {
        Alert.alert(
          'Location Required',
          'GPS location is required for loan verification. Continue without location?',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Continue', 
              onPress: () => captureWithoutLocation() 
            }
          ]
        );
        return;
      }
    }

    setIsProcessing(true);
    try {
      const submission = await capturePhoto();
      if (submission) {
        setCapturedPhoto(submission.imageUri);
        
        // Store submission data for the form screen
        (global as any).capturedSubmission = submission;
        
        Alert.alert(
          'Photo Captured!',
          'Your asset photo has been captured with GPS location.',
          [
            { 
              text: 'Continue to Details', 
              onPress: () => router.push('/(tabs)/upload') 
            },
            { 
              text: 'Retake', 
              style: 'cancel',
              onPress: () => setCapturedPhoto(null)
            }
          ]
        );
      }
    } catch (error) {
      console.error('Capture error:', error);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const captureWithoutLocation = async () => {
    setIsProcessing(true);
    try {
      const submission = await capturePhoto();
      if (submission) {
        setCapturedPhoto(submission.imageUri);
        (global as any).capturedSubmission = submission;
        
        Alert.alert(
          'Photo Captured!',
          'Your asset photo has been captured (no GPS location).',
          [
            { 
              text: 'Continue to Details', 
              onPress: () => router.push('/(tabs)/upload') 
            },
            { 
              text: 'Retake', 
              style: 'cancel',
              onPress: () => setCapturedPhoto(null)
            }
          ]
        );
      }
    } catch (error) {
      console.error('Capture without location error:', error);
      Alert.alert('Error', 'Failed to capture photo.');
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleFlash = () => {
    setFlashMode(flashMode === 'off' ? 'on' : 'off');
  };

  const handleClose = () => {
    // Clear any temporary data
    (global as any).capturedSubmission = null;
    router.back();
  };

  if (!cameraPermission) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Requesting camera access...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.permissionContainer}>
          <Ionicons name="camera-off" size={64} color="#666" />
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionText}>
            Loan verification requires camera access to capture asset photos with GPS location tagging.
          </Text>
          <TouchableOpacity 
            style={styles.permissionButton}
            onPress={requestCameraPermission}
          >
            <Text style={styles.permissionButtonText}>Grant Camera Access</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.permissionButton, styles.secondaryButton]}
            onPress={handleClose}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#000" barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.closeButton}
          onPress={handleClose}
        >
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Capture Asset</Text>
        <TouchableOpacity 
          style={styles.flashButton}
          onPress={toggleFlash}
        >
          <Ionicons 
            name={flashMode === 'on' ? 'flash' : 'flash-off'} 
            size={24} 
            color="#fff" 
          />
        </TouchableOpacity>
      </View>

      {/* Camera Preview */}
      <View style={styles.cameraContainer}>
        {!capturedPhoto ? (
          <CameraView
            ref={ref => setCameraRef(ref as any)}
            style={styles.camera}
            facing="back"
            flash={flashMode}
            mode="picture"
            zoom={0}
          >
            {/* Camera Overlay */}
            <View style={styles.cameraOverlay}>
              {/* Grid Lines */}
              <View style={styles.gridContainer}>
                <View style={styles.gridLineVertical} />
                <View style={styles.gridLineHorizontal} />
              </View>
              
              {/* Capture Frame */}
              <View style={styles.captureFrame} />
            </View>
          </CameraView>
        ) : (
          <View style={styles.previewContainer}>
            <View style={styles.previewImageContainer}>
              {/* Preview would show the captured image */}
              <View style={styles.previewPlaceholder}>
                <Ionicons name="checkmark-circle" size={80} color="#34C759" />
                <Text style={styles.previewText}>Photo Captured Successfully!</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Location Info */}
      <View style={styles.locationContainer}>
        <Ionicons name="location" size={16} color="#fff" />
        <Text style={styles.locationText} numberOfLines={2}>
          {locationInfo || 'Getting location...'}
        </Text>
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        {!capturedPhoto ? (
          <>
            {/* Camera Controls */}
            <View style={styles.cameraControls}>
              <TouchableOpacity 
                style={styles.captureButton}
                onPress={handleCapture}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <View style={styles.captureButtonInner} />
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            {/* Preview Controls */}
            <View style={styles.previewControls}>
              <TouchableOpacity 
                style={[styles.previewButton, styles.retakeButton]}
                onPress={() => setCapturedPhoto(null)}
              >
                <Ionicons name="camera-reverse" size={24} color="#fff" />
                <Text style={styles.previewButtonText}>Retake</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.previewButton, styles.usePhotoButton]}
                onPress={() => router.push('/(tabs)/upload')}
              >
                <Ionicons name="checkmark" size={24} color="#fff" />
                <Text style={styles.previewButtonText}>Use Photo</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Instructions */}
      <View style={styles.instructions}>
        <Text style={styles.instructionsText}>
          {capturedPhoto 
            ? 'Review your photo and add asset details'
            : 'Position the asset in the frame and ensure good lighting'
          }
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#000',
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 16,
    color: '#ccc',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#666',
  },
  secondaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#000',
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  flashButton: {
    padding: 4,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridLineVertical: {
    width: 1,
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    position: 'absolute',
  },
  gridLineHorizontal: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    position: 'absolute',
  },
  captureFrame: {
    width: screenWidth - 80,
    height: (screenWidth - 80) * 0.75,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  previewContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImageContainer: {
    width: screenWidth - 40,
    height: (screenWidth - 40) * 0.75,
    backgroundColor: '#1c1c1e',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewPlaceholder: {
    alignItems: 'center',
    padding: 20,
  },
  previewText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    marginHorizontal: 20,
    borderRadius: 8,
    marginBottom: 16,
  },
  locationText: {
    color: '#fff',
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
    textAlign: 'center',
  },
  controls: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cameraControls: {
    alignItems: 'center',
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  captureButtonInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fff',
  },
  previewControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
    minWidth: 120,
    justifyContent: 'center',
  },
  retakeButton: {
    backgroundColor: 'rgba(255, 59, 48, 0.8)',
  },
  usePhotoButton: {
    backgroundColor: 'rgba(52, 199, 89, 0.8)',
  },
  previewButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  instructions: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  instructionsText: {
    color: '#ccc',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});