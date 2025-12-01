// hooks/useAuth.tsx
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types/submission';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (mobile: string, otp: string, role: 'beneficiary' | 'agency') => Promise<boolean>;
  logout: () => void;
  sendOTP: (mobile: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check auth state only once on mount
  useEffect(() => {
    checkAuthState();
  }, []); // Empty dependency array - runs only once

  const checkAuthState = async () => {
    try {
      const userData = await AsyncStorage.getItem('loan_verify_current_user');
      if (userData) {
        setUser(JSON.parse(userData));
      }
    } catch (error) {
      console.error('Auth check error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const sendOTP = async (mobile: string): Promise<boolean> => {
    try {
      console.log(`Sending OTP to ${mobile}`);
      await new Promise(resolve => setTimeout(resolve, 1500));
      return true;
    } catch (error) {
      console.error('OTP send error:', error);
      return false;
    }
  };

  const login = async (mobile: string, otp: string, role: 'beneficiary' | 'agency'): Promise<boolean> => {
    try {
      console.log(`Verifying OTP ${otp} for ${mobile}`);
      await new Promise(resolve => setTimeout(resolve, 2000));

      if (otp !== '123456' && mobile !== '9876543210') {
        return false;
      }

      const userData: User = {
        phone: mobile,
        name: role === 'beneficiary' ? 'Beneficiary User' : 'Agency Officer',
        role,
        created_at: new Date().toISOString(),
        loan_amount: role === 'beneficiary' ? 50000 : undefined,
        loan_purpose: role === 'beneficiary' ? 'Agricultural Equipment' : undefined
      };
      
      await AsyncStorage.setItem('loan_verify_current_user', JSON.stringify(userData));
      setUser(userData);
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('loan_verify_current_user');
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const value: AuthContextType = {
    user,
    isLoading,
    login,
    logout,
    sendOTP
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}