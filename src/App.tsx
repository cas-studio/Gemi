import React, { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { GemiMobileApp } from './components/GemiMobileApp.js';
import { WaterBubbleCanvas } from './components/WaterBubbleCanvas.js';

const AuthModal = lazy(() =>
  import('./components/AuthModal.js').then((m) => ({ default: m.AuthModal }))
);

const MainAppContent: React.FC = () => {
  const { showAuthModal } = useAuth();

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#f0f4f9] text-[#1f1f1f] flex flex-col relative selection:bg-[#4A88F7]/30 selection:text-[#1f1f1f]">
      {/* 3D Falling Water Bubbles Canvas Background */}
      <WaterBubbleCanvas />

      {/* Mobile-Only Gemi AI Application */}
      <GemiMobileApp />

      {/* Authentication Modal (lazy loaded on demand) */}
      {showAuthModal && (
        <Suspense fallback={null}>
          <AuthModal />
        </Suspense>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}
