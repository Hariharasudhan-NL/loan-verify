// Location Hook - GPS and location services
import { useState, useEffect } from 'react';
import * as Location from 'expo-location';
import { Alert } from 'react-native';

export interface GeoLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number;
  altitudeAccuracy?: number;
}

export function useLocation() {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [permission, setPermission] = useState<Location.PermissionStatus>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkPermission();
  }, []);

  const checkPermission = async () => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      setPermission(status);
    } catch (error) {
      console.error('Error checking location permission:', error);
      setError('Failed to check location permission');
    }
  };

  const requestPermission = async (): Promise<boolean> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setPermission(status);
      
      if (status !== 'granted') {
        setError('Location permission denied');
        return false;
      }
      
      setError(null);
      return true;
    } catch (error) {
      console.error('Error requesting location permission:', error);
      setError('Failed to request location permission');
      return false;
    }
  };

  const getCurrentLocation = async (): Promise<Location.LocationObject | null> => {
    if (permission !== 'granted') {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert(
          'Location Required', 
          'Please enable location services for accurate asset verification'
        );
        return null;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 5000,
      });
      
      setLocation(location);
      return location;
    } catch (error) {
      const errorMsg = 'Failed to get current location';
      setError(errorMsg);
      console.error(errorMsg, error);
      
      Alert.alert(
        'Location Error',
        'Could not determine your location. Please check your GPS settings and try again.'
      );
      
      return null;
    } finally {
      setLoading(false);
    }
  };

  const getAddressFromCoords = async (lat: number, lon: number): Promise<string> => {
    try {
      const [address] = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lon
      });
      
      if (address) {
        const parts = [];
        if (address.street) parts.push(address.street);
        if (address.city) parts.push(address.city);
        if (address.region) parts.push(address.region);
        if (address.country) parts.push(address.country);
        
        return parts.length > 0 ? parts.join(', ') : 'Unknown location';
      }
      
      return 'Location unavailable';
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return 'Location service unavailable';
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    // Haversine formula to calculate distance between two coordinates
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in km
  };

  const isWithinRadius = (
    centerLat: number, 
    centerLon: number, 
    pointLat: number, 
    pointLon: number, 
    radiusKm: number
  ): boolean => {
    const distance = calculateDistance(centerLat, centerLon, pointLat, pointLon);
    return distance <= radiusKm;
  };

  return {
    location,
    permission,
    error,
    loading,
    getCurrentLocation,
    getAddressFromCoords,
    calculateDistance,
    isWithinRadius,
    requestPermission,
    checkPermission,
  };
}