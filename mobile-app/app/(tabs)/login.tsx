// Login Screen - OTP-based authentication for loan verification app
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Alert,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { 
  getUserByPhone, 
  createUser, 
  setCurrentUser, 
  getCurrentUser,
  type User 
} from '../../db/database';
import { validatePhone, formatPhoneNumber } from '../../utils/validation';
import { useAuth } from '../../hooks/useAuth';

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [isNewUser, setIsNewUser] = useState(false);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<'beneficiary' | 'agency'>('beneficiary');
  const [countdown, setCountdown] = useState(0);
  const router = useRouter();
  const { sendOTP, login, isLoading: authLoading } = useAuth();

  useEffect(() => {
    checkExistingLogin();
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const checkExistingLogin = async () => {
    // If user is already logged in, redirect to main screen
    try {
      const currentUser = await getCurrentUser();
      if (currentUser) {
        if (currentUser.role === 'beneficiary') {
          router.replace('/(tabs)');
        } else {
          router.replace('/(agency)/dashboard');
        }
      }
    } catch (error) {
      console.error('Error checking existing login:', error);
    }
  };

  const handleSendOTP = async () => {
    if (!validatePhone(phone)) {
      Alert.alert('Invalid Phone Number', 'Please enter a valid 10-digit phone number');
      return;
    }

    if (isNewUser && !name.trim()) {
      Alert.alert('Name Required', 'Please enter your full name');
      return;
    }

    setLoading(true);
    const formattedPhone = formatPhoneNumber(phone);

    try {
      // Check if user exists for new registration
      if (isNewUser) {
        const existingUser = await getUserByPhone(formattedPhone);
        if (existingUser) {
          Alert.alert(
            'Account Exists', 
            'This phone number is already registered. Please login instead.',
            [{ text: 'OK', onPress: () => setIsNewUser(false) }]
          );
          setLoading(false);
          return;
        }
      }

      // Send OTP using the auth hook
      const otpSent = await sendOTP(formattedPhone);
      if (otpSent) {
        setIsOtpSent(true);
        setCountdown(30); // 30 seconds countdown for resend
        Alert.alert('OTP Sent', 'Verification code has been sent to your phone');
      } else {
        Alert.alert('Error', 'Failed to send OTP. Please try again.');
      }
    } catch (error) {
      console.error('OTP send error:', error);
      Alert.alert('Error', 'Failed to send OTP. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      Alert.alert('Invalid OTP', 'Please enter a valid 6-digit OTP');
      return;
    }

    // Demo OTP for testing
    if (otp !== '123456' && phone !== '9876543210') {
      Alert.alert('Invalid OTP', 'Please enter 123456 for demo purposes');
      return;
    }

    setLoading(true);
    const formattedPhone = formatPhoneNumber(phone);

    try {
      // Verify OTP and login
      const success = await login(formattedPhone, otp, role);
      
      if (success) {
        // Create user in local database if new user
        if (isNewUser) {
          const userData: User = {
            phone: formattedPhone,
            name: name.trim(),
            role: role,
            created_at: new Date().toISOString(),
            loan_amount: role === 'beneficiary' ? 50000 : undefined,
            loan_purpose: role === 'beneficiary' ? 'Agricultural Equipment' : undefined
          };
          await createUser(userData);
          await setCurrentUser(userData);
        }

        Alert.alert(
          'Success!', 
          isNewUser ? 'Account created successfully!' : 'Login successful!',
          [{ 
            text: 'Continue', 
            onPress: () => {
              if (role === 'beneficiary') {
                router.replace('/(tabs)');
              } else {
                router.replace('/(agency)/dashboard');
              }
            }
          }]
        );
      } else {
        Alert.alert('Verification Failed', 'Invalid OTP. Please try again.');
      }
    } catch (error) {
      console.error('Login error:', error);
      Alert.alert('Error', 'Failed to complete login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOfficerLogin = () => {
    // Pre-fill officer credentials for demo
    setPhone('9876543210');
    setRole('agency');
    setIsNewUser(false);
    Alert.alert('Demo Mode', 'Officer credentials loaded. Use OTP: 123456');
  };

  const handleResendOTP = async () => {
    if (countdown > 0) return;
    
    const formattedPhone = formatPhoneNumber(phone);
    setLoading(true);
    try {
      const otpSent = await sendOTP(formattedPhone);
      if (otpSent) {
        setCountdown(30);
        Alert.alert('OTP Resent', 'New verification code has been sent');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to resend OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = (newRole: 'beneficiary' | 'agency') => {
    setRole(newRole);
    if (newRole === 'agency') {
      // Clear form when switching to agency role
      if (isNewUser) {
        setName('');
      }
    }
  };

  if (authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Checking authentication...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.title}>🏦 Loan Verifier</Text>
          <Text style={styles.subtitle}>
            Secure Loan Utilization Tracking
          </Text>
        </View>

        {/* Role Selection */}
        <View style={styles.roleSection}>
          <Text style={styles.sectionLabel}>I am a:</Text>
          <View style={styles.roleSelector}>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === 'beneficiary' && styles.roleButtonActive
              ]}
              onPress={() => handleRoleChange('beneficiary')}
            >
              <Text style={[
                styles.roleButtonText,
                role === 'beneficiary' && styles.roleButtonTextActive
              ]}>
                👤 Beneficiary
              </Text>
              <Text style={styles.roleDescription}>
                Submit asset verification
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === 'agency' && styles.roleButtonActive
              ]}
              onPress={() => handleRoleChange('agency')}
            >
              <Text style={[
                styles.roleButtonText,
                role === 'agency' && styles.roleButtonTextActive
              ]}>
                👨‍💼 State Agency
              </Text>
              <Text style={styles.roleDescription}>
                Review submissions
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Login Form */}
        <View style={styles.form}>
          {isNewUser && (
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                placeholder="Enter your full name"
                value={name}
                onChangeText={setName}
                style={styles.input}
                autoCapitalize="words"
                editable={!isOtpSent}
                placeholderTextColor="#999"
              />
            </View>
          )}

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput
              placeholder="Enter 10-digit mobile number"
              value={phone}
              onChangeText={setPhone}
              style={styles.input}
              keyboardType="phone-pad"
              maxLength={10}
              editable={!isOtpSent}
              placeholderTextColor="#999"
            />
          </View>

          {isOtpSent && (
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Verification Code</Text>
              <TextInput
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChangeText={setOtp}
                style={styles.input}
                keyboardType="number-pad"
                maxLength={6}
                placeholderTextColor="#999"
                autoFocus
              />
              <Text style={styles.otpHint}>
                💡 Demo OTP: <Text style={styles.otpDemo}>123456</Text>
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            {!isOtpSent ? (
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  (loading || !phone || (isNewUser && !name.trim())) && styles.buttonDisabled
                ]}
                onPress={handleSendOTP}
                disabled={loading || !phone || (isNewUser && !name.trim())}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {isNewUser ? "Send Verification Code" : "Login with OTP"}
                  </Text>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  (loading || !otp || otp.length !== 6) && styles.buttonDisabled
                ]}
                onPress={handleVerifyOTP}
                disabled={loading || !otp || otp.length !== 6}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.primaryButtonText}>Verify & Continue</Text>
                )}
              </TouchableOpacity>
            )}

            {isOtpSent && (
              <TouchableOpacity 
                onPress={handleResendOTP}
                style={[
                  styles.secondaryButton,
                  countdown > 0 && styles.buttonDisabled
                ]}
                disabled={loading || countdown > 0}
              >
                <Text style={styles.secondaryButtonText}>
                  {loading ? "Sending..." : 
                   countdown > 0 ? `Resend in ${countdown}s` : "Resend OTP"}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Toggle between Login/Signup */}
          {!isOtpSent && (
            <TouchableOpacity 
              onPress={() => setIsNewUser(!isNewUser)}
              style={styles.toggleButton}
            >
              <Text style={styles.toggleText}>
                {isNewUser 
                  ? "Already have an account? Sign In" 
                  : "New to Loan Verifier? Create Account"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Demo Section */}
        <View style={styles.demoSection}>
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>Quick Access</Text>
            <View style={styles.dividerLine} />
          </View>
          
          <TouchableOpacity 
            style={styles.demoButton}
            onPress={handleOfficerLogin}
            disabled={isOtpSent}
          >
            <Text style={styles.demoButtonText}>🚀 Try Demo: Agency Officer</Text>
          </TouchableOpacity>
          
          <Text style={styles.demoHint}>
            Phone: 9876543210 | OTP: 123456
          </Text>
        </View>

        {/* Features List */}
        <View style={styles.features}>
          <Text style={styles.featuresTitle}>Why Loan Verifier?</Text>
          <View style={styles.featuresGrid}>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>📍</Text>
              <Text style={styles.featureText}>Geo-tagged verification</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>📷</Text>
              <Text style={styles.featureText}>Photo documentation</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>🤖</Text>
              <Text style={styles.featureText}>AI-powered validation</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>⚡</Text>
              <Text style={styles.featureText}>Offline capability</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>🔄</Text>
              <Text style={styles.featureText}>Real-time sync</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>✅</Text>
              <Text style={styles.featureText}>Officer approval</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 60,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  roleSection: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  roleSelector: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  roleButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  roleButtonActive: {
    backgroundColor: '#007AFF',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  roleButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
  },
  roleButtonTextActive: {
    color: 'white',
  },
  roleDescription: {
    fontSize: 11,
    color: '#9ca3af',
    textAlign: 'center',
  },
  form: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 24,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#f9fafb',
    color: '#1f2937',
  },
  otpHint: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
  },
  otpDemo: {
    fontWeight: 'bold',
    color: '#007AFF',
  },
  buttonContainer: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  secondaryButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
    shadowOpacity: 0,
    elevation: 0,
  },
  toggleButton: {
    padding: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  toggleText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '500',
  },
  demoSection: {
    marginBottom: 32,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e5e7eb',
  },
  dividerText: {
    paddingHorizontal: 16,
    color: '#6b7280',
    fontSize: 14,
    fontWeight: '500',
  },
  demoButton: {
    backgroundColor: '#10b981',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  demoButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  demoHint: {
    textAlign: 'center',
    color: '#6b7280',
    fontSize: 12,
    fontStyle: 'italic',
  },
  features: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  featuresTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
    textAlign: 'center',
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featureItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    padding: 8,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
  },
  featureEmoji: {
    fontSize: 16,
    marginRight: 8,
  },
  featureText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
    flex: 1,
  },
});