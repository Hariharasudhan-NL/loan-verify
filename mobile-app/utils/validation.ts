// Form validation and formatting utilities
export const validatePhone = (phone: string): boolean => {
  return /^\d{10}$/.test(phone);
};

export const validateLoanAmount = (amount: string): boolean => {
  if (!amount) return true; // Optional field
  const num = parseFloat(amount);
  return !isNaN(num) && num >= 0 && /^\d+(\.\d{1,2})?$/.test(amount);
};

export const formatCurrency = (amount: number): string => {
  return `₹${amount.toLocaleString('en-IN')}`;
};

export const validateAssetType = (type: string): boolean => {
  if (!type.trim()) return false;
  const validTypes = ['Tractor', 'Harvester', 'Plough', 'Livestock', 'Irrigation', 'Vehicle', 'Equipment', 'Construction'];
  return validTypes.includes(type) || type.trim().length > 2;
};

export const formatPhoneNumber = (phone: string): string => {
  return phone.replace(/\D/g, ''); // Remove non-digit characters
};

export const validateEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

export const validateRequired = (value: string): boolean => {
  return value.trim().length > 0;
};

export const validateDescription = (description: string): boolean => {
  return description.length <= 500; // Max 500 characters
};

export const validateCoordinates = (lat: number, lng: number): boolean => {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
};

export const sanitizeInput = (input: string): string => {
  return input.trim().replace(/[<>]/g, ''); // Basic sanitization
};