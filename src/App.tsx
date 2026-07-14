import React, { useState } from 'react';
import LoginPage from './components/LoginPage';
import Dashboard from './components/Dashboard';
import { CartProvider } from './components/CartContext';
import { SplitwiseProvider } from './components/SplitwiseContext';
import { Toaster } from 'sonner';
import AIChat from './components/AIChat';
import { AuthProvider } from './providers/AuthProvider';
import { QueryProvider } from './providers/QueryProvider';
import { SocketProvider } from './lib/socket/SocketProvider';
import { TravelProvider } from './contexts/TravelContext';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
  };

  return (
    <QueryProvider>
      <AuthProvider>
        <SocketProvider>
          <TravelProvider>
            <SplitwiseProvider>
              <CartProvider>
                <div className="min-h-screen bg-background">
                  {isLoggedIn ? (
                    <Dashboard onLogout={handleLogout} />
                  ) : (
                    <LoginPage onLogin={handleLogin} />
                  )}
                  <AIChat/>
                </div>
                <Toaster position="top-right" richColors />
              </CartProvider>
            </SplitwiseProvider>
          </TravelProvider>
        </SocketProvider>
      </AuthProvider>
    </QueryProvider>
  );
}
