import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api.js';
import type { User, UserUsageStats, UserSubscription, SubscriptionTierId } from '../types/index.js';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  userUsage: UserUsageStats | null;
  subscription: UserSubscription | null;
  refreshUsage: () => Promise<void>;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name?: string) => Promise<void>;
  googleLogin: (email: string, name: string, avatar?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  deleteAccount: () => Promise<void>;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;
  authModalMode: 'login' | 'register' | 'forgot';
  setAuthModalMode: (mode: 'login' | 'register' | 'forgot') => void;
  openLoginModal: () => void;
  openSignUpModal: () => void;
  showSubscriptionModal: boolean;
  setShowSubscriptionModal: (show: boolean) => void;
  subscriptionModalTab: 'plans' | 'credits' | 'invoices';
  openSubscriptionModal: (tab?: 'plans' | 'credits' | 'invoices') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userUsage, setUserUsage] = useState<UserUsageStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [subscriptionModalTab, setSubscriptionModalTab] = useState<'plans' | 'credits' | 'invoices'>('plans');

  const refreshUsage = async () => {
    try {
      const stats = await api.getUsageStats();
      setUserUsage(stats);
      if (stats.subscription && user) {
        setUser((prev) => (prev ? { ...prev, subscription: stats.subscription } : prev));
      }
    } catch {
      // Ignore background refresh errors
    }
  };

  useEffect(() => {
    async function checkAuth() {
      const token = api.getToken();
      if (!token) {
        try {
          const res = await api.guestLogin();
          setUser(res.user);
        } catch (err) {
          console.warn('Guest login failed:', err);
        } finally {
          setIsLoading(false);
          refreshUsage();
        }
        return;
      }
      try {
        const { user } = await api.getMe();
        setUser(user);
        refreshUsage();
      } catch (err) {
        console.warn('Session verification failed, falling back to guest:', err);
        try {
          const res = await api.guestLogin();
          setUser(res.user);
          refreshUsage();
        } catch {
          api.setToken(null);
          setUser(null);
        }
      } finally {
        setIsLoading(false);
      }
    }
    checkAuth();
  }, []);

  const login = async (email: string, pass: string) => {
    setIsLoading(true);
    try {
      const res = await api.login(email, pass);
      setUser(res.user);
      setShowAuthModal(false);
      await refreshUsage();
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, pass: string, name?: string) => {
    setIsLoading(true);
    try {
      const res = await api.register(email, pass, name);
      setUser(res.user);
      setShowAuthModal(false);
      await refreshUsage();
    } finally {
      setIsLoading(false);
    }
  };

  const googleLogin = async (email: string, name: string, avatar?: string) => {
    setIsLoading(true);
    try {
      const res = await api.googleLogin(email, name, avatar);
      setUser(res.user);
      setShowAuthModal(false);
      await refreshUsage();
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await api.logout();
      setUser(null);
      setUserUsage(null);
    } finally {
      setIsLoading(false);
    }
  };

  const updateProfile = async (data: Partial<User>) => {
    const res = await api.updateProfile(data);
    setUser(res.user);
  };

  const deleteAccount = async () => {
    await api.deleteAccount();
    setUser(null);
    setUserUsage(null);
  };

  const openLoginModal = () => {
    setAuthModalMode('login');
    setShowAuthModal(true);
  };

  const openSignUpModal = () => {
    setAuthModalMode('register');
    setShowAuthModal(true);
  };

  const openSubscriptionModal = (tab: 'plans' | 'credits' | 'invoices' = 'plans') => {
    setSubscriptionModalTab(tab);
    setShowSubscriptionModal(true);
    refreshUsage();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        userUsage,
        subscription: userUsage?.subscription || user?.subscription || null,
        refreshUsage,
        login,
        register,
        googleLogin,
        logout,
        updateProfile,
        deleteAccount,
        showAuthModal,
        setShowAuthModal,
        authModalMode,
        setAuthModalMode,
        openLoginModal,
        openSignUpModal,
        showSubscriptionModal,
        setShowSubscriptionModal,
        subscriptionModalTab,
        openSubscriptionModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
