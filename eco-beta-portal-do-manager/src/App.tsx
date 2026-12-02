/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AuthPortal } from './components/AuthPortal';
import { ManagerPortal } from './components/ManagerPortal';
import { api, clearStoredToken, getStoredToken, setStoredToken } from './lib/api';
import type { PortalUser } from './types/portal';

export default function App() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }

    api
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        clearStoredToken();
        setUser(null);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  const handleAuthenticated = (authenticatedUser: PortalUser, token: string, remember: boolean) => {
    setStoredToken(token, remember);
    setUser(authenticatedUser);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      clearStoredToken();
      setUser(null);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F3F6F4] flex items-center justify-center text-sm text-[#64706B]">
        A verificar sessão ECO BETA...
      </div>
    );
  }

  if (!user) {
    return <AuthPortal onAuthenticated={handleAuthenticated} />;
  }

  return <ManagerPortal user={user} onLogout={handleLogout} />;
}
