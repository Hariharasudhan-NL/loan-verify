// services/aiValidationService.ts
import * as FileSystem from 'expo-file-system';
import * as Location from 'expo-location';

export interface ValidationResult {
  isValid: boolean;
  confidence: number;
  issues: string[];
  metadata: {
    timestamp: string;
    location: {
      latitude: number;
      longitude: number;
      accuracy: number;
    };
    imageSize: number;
    assetType?: string;
  };
}

export class AIValidationService {
  static async validateSubmission(
    imageUri: string, 
    expectedAssetType: string
  ): Promise<ValidationResult> {
    const validationResult: ValidationResult = {
      isValid: false,
      confidence: 0,
      issues: [],
      metadata: await this.extractMetadata(imageUri)
    };

    // Validate timestamp (within 24 hours)
    const timestampValid = this.validateTimestamp(validationResult.metadata.timestamp);
    if (!timestampValid) {
      validationResult.issues.push('Timestamp is too old');
    }

    // Validate location
    const locationValid = await this.validateLocation(validationResult.metadata.location);
    if (!locationValid) {
      validationResult.issues.push('Location verification failed');
    }

    // Validate image quality
    const imageQuality = await this.validateImageQuality(imageUri);
    if (!imageQuality.valid) {
      validationResult.issues.push(`Image quality: ${imageQuality.issue}`);
    }

    // AI Asset Recognition (Simulated)
    const assetRecognition = await this.recognizeAsset(imageUri, expectedAssetType);
    validationResult.confidence = assetRecognition.confidence;
    
    if (assetRecognition.confidence > 0.7) {
      validationResult.isValid = true;
      validationResult.metadata.assetType = assetRecognition.identifiedType;
    } else {
      validationResult.issues.push(`Low confidence in asset recognition: ${assetRecognition.confidence}`);
    }

    return validationResult;
  }

  private static async extractMetadata(imageUri: string) {
    try {
      const imageInfo = await FileSystem.getInfoAsync(imageUri);
      const location = await Location.getCurrentPositionAsync({});
      
      return {
        timestamp: new Date().toISOString(),
        location: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy
        },
        imageSize: imageInfo.size || 0
      };
    } catch (error) {
      console.error('Error extracting metadata:', error);
      return {
        timestamp: new Date().toISOString(),
        location: { latitude: 0, longitude: 0, accuracy: 0 },
        imageSize: 0
      };
    }
  }

  private static validateTimestamp(timestamp: string): boolean {
    const submissionTime = new Date(timestamp);
    const now = new Date();
    const hoursDiff = (now.getTime() - submissionTime.getTime()) / (1000 * 60 * 60);
    return hoursDiff <= 24; // Must be within 24 hours
  }

  private static async validateLocation(location: { latitude: number; longitude: number; accuracy: number }): Promise<boolean> {
    // Basic location validation
    // In production, you might check if location is within expected area
    return location.accuracy < 100; // Accuracy within 100 meters
  }

  private static async validateImageQuality(imageUri: string): Promise<{ valid: boolean; issue?: string }> {
    try {
      const imageInfo = await FileSystem.getInfoAsync(imageUri);
      
      if (!imageInfo.exists) {
        return { valid: false, issue: 'Image file not found' };
      }

      if ((imageInfo.size || 0) < 10000) { // 10KB minimum
        return { valid: false, issue: 'Image file too small' };
      }

      if ((imageInfo.size || 0) > 10000000) { // 10MB maximum
        return { valid: false, issue: 'Image file too large' };
      }

      return { valid: true };
    } catch (error) {
      return { valid: false, issue: 'Unable to read image file' };
    }
  }

  private static async recognizeAsset(imageUri: string, expectedAssetType: string): Promise<{ confidence: number; identifiedType: string }> {
    // Simulate AI processing - replace with actual AI service
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Demo logic - in production, integrate with actual AI service
    const assetTypes = ['tractor', 'livestock', 'irrigation', 'vehicle', 'equipment'];
    const randomConfidence = 0.3 + Math.random() * 0.6; // 0.3 to 0.9
    
    // Bias toward expected type for demo
    const isExpectedType = Math.random() > 0.3;
    const identifiedType = isExpectedType ? expectedAssetType.toLowerCase() : assetTypes[Math.floor(Math.random() * assetTypes.length)];
    
    return {
      confidence: randomConfidence,
      identifiedType
    };
  }

  // Utility method to check if AI validation is available
  static async isAIAvailable(): Promise<boolean> {
    // Check if we have network connectivity for cloud-based AI
    // Or if on-device ML is available
    return true; // For demo purposes
  }

  // Method to validate multiple assets in batch
  static async validateBatch(submissions: Array<{ imageUri: string; expectedAssetType: string }>): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];
    
    for (const submission of submissions) {
      const result = await this.validateSubmission(submission.imageUri, submission.expectedAssetType);
      results.push(result);
    }
    
    return results;
  }
}

// Simple hook for React components
export const useAIValidation = () => {
  const validateAsset = async (imageUri: string, expectedAssetType: string): Promise<ValidationResult> => {
    return await AIValidationService.validateSubmission(imageUri, expectedAssetType);
  };

  const validateMultipleAssets = async (submissions: Array<{ imageUri: string; expectedAssetType: string }>): Promise<ValidationResult[]> => {
    return await AIValidationService.validateBatch(submissions);
  };

  const checkAIAvailability = async (): Promise<boolean> => {
    return await AIValidationService.isAIAvailable();
  };

  return {
    validateAsset,
    validateMultipleAssets,
    checkAIAvailability
  };
};