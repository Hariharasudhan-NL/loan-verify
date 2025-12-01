// Upload Screen - Asset submission form for loan verification
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Alert,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { useOffline } from '../../hooks/useOffline';
import { useAI } from '../../services/aiValidationService';
import { syncService } from '../../services/syncService';
import { saveSubmission, getCurrentUser } from '../../db/database';
import { validateLoanAmount, validateAssetType, formatCurrency } from '../../utils/validation';
import { Ionicons } from '@expo/vector-icons';

interface AssetSubmission {
  id: string;
  imageUri: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  asset_type: string;
  loan_amount?: number;
  description?: string;
  status: 'pending' | 'ai_verified' | 'ai_rejected' | 'approved' | 'rejected';
  ai_confidence?: number;
  ai_flags?: string[];
  is_synced: boolean;
  created_at: string;
}

export default function UploadScreen() {
  const [formData, setFormData] = useState({
    assetType: '',
    loanAmount: '',
    description: ''
  });
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [locationInfo, setLocationInfo] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiValidating, setAiValidating] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  
  const router = useRouter();
  const { user } = useAuth();
  const { isOnline } = useOffline();
  const { validateAsset } = useAI();

  useEffect(() => {
    loadCapturedData();
  }, []);

  const loadCapturedData = () => {
    const submission = (global as any).capturedSubmission;
    if (submission) {
      setCapturedImage(submission.imageUri);
      setLocationInfo(
        `📍 ${submission.latitude.toFixed(4)}, ${submission.longitude.toFixed(4)} • ${new Date(submission.timestamp).toLocaleString()}`
      );
    } else {
      Alert.alert(
        'No Photo Captured',
        'Please capture a photo first before filling out asset details.',
        [
          { 
            text: 'Capture Photo', 
            onPress: () => router.push('/modal/camera') 
          },
          { 
            text: 'Cancel', 
            style: 'cancel',
            onPress: () => router.back()
          }
        ]
      );
    }
  };

  const handleAssetTypeSelect = (type: string) => {
    setFormData(prev => ({ ...prev, assetType: type }));
  };

  const handleAIValidation = async () => {
    if (!capturedImage) return;

    setAiValidating(true);
    try {
      const submission = (global as any).capturedSubmission;
      const result = await validateAsset(submission);
      setAiResult(result);
      
      if (!result.isValid) {
        Alert.alert(
          'AI Validation Alert',
          `The AI detected potential issues:\n\n${result.flags.join('\n• ')}\n\n${result.suggestions.join('\n• ')}`,
          [{ text: 'Continue Anyway' }, { text: 'Retake Photo', onPress: () => router.push('/modal/camera') }]
        );
      }
    } catch (error) {
      console.error('AI validation error:', error);
      Alert.alert('AI Service Unavailable', 'Continuing without AI validation.');
    } finally {
      setAiValidating(false);
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.assetType.trim()) {
      Alert.alert('Missing Information', 'Please select an asset type');
      return;
    }

    if (formData.loanAmount && !validateLoanAmount(formData.loanAmount)) {
      Alert.alert('Invalid Amount', 'Please enter a valid loan amount');
      return;
    }

    if (!validateAssetType(formData.assetType)) {
      Alert.alert('Invalid Asset', 'Please select a valid asset type from the list');
      return;
    }

    if (!capturedImage) {
      Alert.alert('No Photo', 'Please capture a photo of the asset');
      return;
    }

    setIsSubmitting(true);

    try {
      const submissionData = (global as any).capturedSubmission;
      const currentUser = await getCurrentUser();

      // Perform AI validation if not already done
      let validationResult = aiResult;
      if (!validationResult) {
        setAiValidating(true);
        validationResult = await validateAsset(submissionData);
        setAiValidating(false);
      }

      const newSubmission: Omit<AssetSubmission, 'id'> = {
        imageUri: submissionData.imageUri,
        latitude: submissionData.latitude,
        longitude: submissionData.longitude,
        timestamp: submissionData.timestamp,
        asset_type: formData.assetType.trim(),
        loan_amount: formData.loanAmount ? parseFloat(formData.loanAmount) : undefined,
        description: formData.description.trim(),
        status: validationResult.isValid ? 'pending' : 'ai_rejected',
        ai_confidence: validationResult.confidence,
        ai_flags: validationResult.flags,
        is_synced: false,
        created_at: new Date().toISOString()
      };

      // Save to local database
      await saveSubmission(newSubmission);

      // Queue for sync
      await syncService.queueSubmission(newSubmission as AssetSubmission);

      // Clear captured data
      (global as any).capturedSubmission = null;

      Alert.alert(
        'Submission Saved!',
        validationResult.isValid 
          ? 'Your asset verification has been submitted for officer review.' 
          : 'Submission saved but requires manual review due to AI flags.',
        [
          { 
            text: 'View Submissions', 
            onPress: () => router.push('/(tabs)/history') 
          },
          { 
            text: 'Submit Another', 
            onPress: () => {
              setFormData({ assetType: '', loanAmount: '', description: '' });
              setCapturedImage(null);
              setAiResult(null);
              router.push('/modal/camera');
            }
          }
        ]
      );

    } catch (error) {
      console.error('Submission error:', error);
      Alert.alert('Error', 'Failed to save submission. Please try again.');
    } finally {
      setIsSubmitting(false);
      setAiValidating(false);
    }
  };

  const assetTypes = [
    { type: 'Tractor', emoji: '🚜', description: 'Agricultural tractor' },
    { type: 'Harvester', emoji: '🌾', description: 'Crop harvesting machine' },
    { type: 'Plough', emoji: '⚒️', description: 'Soil preparation equipment' },
    { type: 'Livestock', emoji: '🐄', description: 'Cattle, goats, poultry' },
    { type: 'Irrigation', emoji: '💧', description: 'Pumps, pipes, systems' },
    { type: 'Vehicle', emoji: '🚗', description: 'Transport vehicle' },
    { type: 'Equipment', emoji: '🔧', description: 'Other farm equipment' },
    { type: 'Construction', emoji: '🏗️', description: 'Building materials' }
  ];

  if (!capturedImage) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading captured photo...</Text>
        <TouchableOpacity 
          style={styles.captureButton}
          onPress={() => router.push('/modal/camera')}
        >
          <Text style={styles.captureButtonText}>📸 Capture Photo</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView 
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Asset Details</Text>
          <Text style={styles.subtitle}>Complete your loan verification submission</Text>
        </View>

        {/* Captured Photo Preview */}
        <View style={styles.photoSection}>
          <Text style={styles.sectionTitle}>Captured Photo</Text>
          <View style={styles.photoContainer}>
            <Image 
              source={{ uri: capturedImage }} 
              style={styles.capturedImage}
              resizeMode="cover"
            />
            <TouchableOpacity 
              style={styles.retakeButton}
              onPress={() => router.push('/modal/camera')}
            >
              <Ionicons name="camera-reverse" size={20} color="#007AFF" />
              <Text style={styles.retakeButtonText}>Retake</Text>
            </TouchableOpacity>
          </View>
          {locationInfo && (
            <Text style={styles.locationText}>{locationInfo}</Text>
          )}
        </View>

        {/* AI Validation */}
        <View style={styles.aiSection}>
          <View style={styles.aiHeader}>
            <Text style={styles.sectionTitle}>AI Validation</Text>
            <TouchableOpacity 
              style={styles.validateButton}
              onPress={handleAIValidation}
              disabled={aiValidating}
            >
              {aiValidating ? (
                <ActivityIndicator size="small" color="#007AFF" />
              ) : (
                <Text style={styles.validateButtonText}>🤖 Validate</Text>
              )}
            </TouchableOpacity>
          </View>

          {aiResult && (
            <View style={[
              styles.aiResult,
              aiResult.isValid ? styles.aiValid : styles.aiInvalid
            ]}>
              <Text style={styles.aiResultTitle}>
                {aiResult.isValid ? '✅ AI Verified' : '⚠️ Needs Review'}
              </Text>
              <Text style={styles.aiConfidence}>
                Confidence: {(aiResult.confidence * 100).toFixed(0)}%
              </Text>
              {aiResult.assetType && (
                <Text style={styles.aiAssetType}>
                  Detected: {aiResult.assetType}
                </Text>
              )}
              {aiResult.flags.length > 0 && (
                <View style={styles.flagsContainer}>
                  <Text style={styles.flagsTitle}>AI Flags:</Text>
                  {aiResult.flags.map((flag: string, index: number) => (
                    <Text key={index} style={styles.flagText}>• {flag}</Text>
                  ))}
                </View>
              )}
              {aiResult.suggestions.length > 0 && (
                <View style={styles.suggestionsContainer}>
                  <Text style={styles.suggestionsTitle}>Suggestions:</Text>
                  {aiResult.suggestions.map((suggestion: string, index: number) => (
                    <Text key={index} style={styles.suggestionText}>• {suggestion}</Text>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        {/* Asset Type Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Asset Type <Text style={styles.required}>*</Text>
          </Text>
          <Text style={styles.sectionDescription}>
            Select the primary asset purchased with the loan
          </Text>
          
          <View style={styles.assetGrid}>
            {assetTypes.map((asset) => (
              <TouchableOpacity
                key={asset.type}
                style={[
                  styles.assetButton,
                  formData.assetType === asset.type && styles.assetButtonSelected
                ]}
                onPress={() => handleAssetTypeSelect(asset.type)}
              >
                <Text style={styles.assetEmoji}>{asset.emoji}</Text>
                <Text style={styles.assetTypeText}>{asset.type}</Text>
                <Text style={styles.assetDescription}>{asset.description}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Custom Asset Input */}
          {formData.assetType && !assetTypes.find(a => a.type === formData.assetType) && (
            <TextInput
              placeholder="Describe your asset type..."
              value={formData.assetType}
              onChangeText={(text) => setFormData(prev => ({ ...prev, assetType: text }))}
              style={styles.input}
              autoCapitalize="words"
            />
          )}
        </View>

        {/* Loan Amount */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Loan Amount</Text>
          <Text style={styles.sectionDescription}>
            Enter the amount used for this asset (optional)
          </Text>
          <View style={styles.amountContainer}>
            <Text style={styles.currencySymbol}>₹</Text>
            <TextInput
              placeholder="0.00"
              value={formData.loanAmount}
              onChangeText={(text) => setFormData(prev => ({ ...prev, loanAmount: text }))}
              style={styles.amountInput}
              keyboardType="decimal-pad"
              placeholderTextColor="#999"
            />
          </View>
          {formData.loanAmount && (
            <Text style={styles.amountPreview}>
              {formatCurrency(parseFloat(formData.loanAmount) || 0)}
            </Text>
          )}
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.sectionDescription}>
            Additional details about the asset (optional)
          </Text>
          <TextInput
            placeholder="e.g., Brand, model, condition, specific features..."
            value={formData.description}
            onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
            style={[styles.input, styles.textArea]}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholderTextColor="#999"
          />
        </View>

        {/* Submission Info */}
        <View style={styles.infoSection}>
          <View style={styles.infoItem}>
            <Ionicons name="cloud-offline" size={16} color="#666" />
            <Text style={styles.infoText}>
              {isOnline ? '✅ Online - Will sync automatically' : '🔴 Offline - Will sync when online'}
            </Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="shield-checkmark" size={16} color="#666" />
            <Text style={styles.infoText}>
              Your data is secure and encrypted
            </Text>
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            (!formData.assetType || isSubmitting) && styles.submitButtonDisabled
          ]}
          onPress={handleSubmit}
          disabled={!formData.assetType || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.submitButtonText}>
                Submit for Verification
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Bottom Spacing */}
        <View style={styles.bottomSpacing} />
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
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  captureButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 20,
  },
  captureButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
  },
  photoSection: {
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 8,
  },
  required: {
    color: '#dc2626',
  },
  sectionDescription: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 12,
    lineHeight: 20,
  },
  photoContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 8,
  },
  capturedImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 12,
  },
  retakeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 6,
    backgroundColor: 'transparent',
  },
  retakeButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  locationText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  aiSection: {
    marginBottom: 24,
  },
  aiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  validateButton: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  validateButtonText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
  aiResult: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  aiValid: {
    borderLeftWidth: 4,
    borderLeftColor: '#10b981',
  },
  aiInvalid: {
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  aiResultTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  aiConfidence: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 4,
  },
  aiAssetType: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 8,
  },
  flagsContainer: {
    marginBottom: 8,
  },
  flagsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#dc2626',
    marginBottom: 4,
  },
  flagText: {
    fontSize: 12,
    color: '#dc2626',
    lineHeight: 16,
  },
  suggestionsContainer: {
    marginTop: 8,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#059669',
    marginBottom: 4,
  },
  suggestionText: {
    fontSize: 12,
    color: '#059669',
    lineHeight: 16,
  },
  assetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  assetButton: {
    width: '48%',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  assetButtonSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#f0f9ff',
  },
  assetEmoji: {
    fontSize: 24,
    marginBottom: 8,
  },
  assetTypeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
    textAlign: 'center',
  },
  assetDescription: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 14,
  },
  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: '#1e293b',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 16,
  },
  currencySymbol: {
    fontSize: 16,
    color: '#64748b',
    marginRight: 8,
    fontWeight: '600',
  },
  amountInput: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 16,
    color: '#1e293b',
  },
  amountPreview: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
    marginTop: 8,
  },
  infoSection: {
    backgroundColor: '#f1f5f9',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#475569',
    marginLeft: 8,
    flex: 1,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    borderRadius: 12,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: '#cbd5e1',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  bottomSpacing: {
    height: 20,
  },
});