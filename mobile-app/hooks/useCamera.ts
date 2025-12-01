// Camera Hook - Camera permissions and photo capture
import { useState, useEffect } from 'react';
import { CameraView, useCameraPermissions, CameraType } from 'expo-camera';
import * as Location from 'expo-location';
import { Alert } from 'react-native';
import { AssetSubmission } from '../types/submission';

export function useCamera() {
  const [permission, requestPermission] = useCameraPermissions();
  const [locationPermission, setLocationPermission] = useState<Location.PermissionStatus>();
  const [cameraRef, setCameraRef] = useState<CameraView>();
  const [flashMode, setFlashMode] = useState<'off' | 'on'>('off');

  useEffect(() => {
    checkLocationPermission();
  }, []);

  const checkLocationPermission = async () => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      setLocationPermission(status);
    } catch (error) {
      console.error('Error checking location permission:', error);
    }
  };

  const requestLocationPermission = async (): Promise<boolean> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationPermission(status);
      return status === 'granted';
    } catch (error) {
      console.error('Error requesting location permission:', error);
      return false;
    }
  };

  const capturePhoto = async (): Promise<AssetSubmission | null> => {
    if (!cameraRef) {
      Alert.alert('Error', 'Camera not ready');
      return null;
    }

    // Ensure camera permission
    if (!permission?.granted) {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert('Permission Required', 'Camera permission is needed to capture photos');
        return null;
      }
    }

    try {
      // Capture photo
      const photo = await cameraRef.takePictureAsync({
        quality: 0.8,
        exif: true,
        skipProcessing: false,
      });

      // Get location if permission granted
      let location = null;
      if (locationPermission === 'granted') {
        try {
          location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 5000,
          });
        } catch (locationError) {
          console.warn('Location capture failed:', locationError);
        }
      }

      const submission: AssetSubmission = {
        id: Math.random().toString(36).substr(2, 9) + Date.now().toString(36),
        imageUri: photo.uri,
        latitude: location?.coords.latitude || 0,
        longitude: location?.coords.longitude || 0,
        timestamp: new Date().toISOString(),
        status: 'pending',
        ai_confidence: 0,
        asset_type: 'unknown',
        is_synced: false,
        created_at: new Date().toISOString()
      };

      return submission;
    } catch (error) {
      console.error('Capture error:', error);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
      return null;
    }
  };

  const toggleFlash = () => {
    setFlashMode(flashMode === 'off' ? 'on' : 'off');
  };

  const switchCamera = () => {
    // This would switch between front/back camera
    // For now, we'll just use back camera
  };

  return {
    permission,
    requestPermission,
    locationPermission,
    requestLocationPermission,
    cameraRef,
    setCameraRef,
    capturePhoto,
    flashMode,
    toggleFlash,
    switchCamera,
  };
}