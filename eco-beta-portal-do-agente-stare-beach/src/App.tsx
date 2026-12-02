/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { setAuthToken } from './api';
import { AgentPortal } from './components/AgentPortal';
import { AuthFlow } from './components/AuthFlow';
import type { AgentProfile } from './types';

export default function App() {
  const [agent, setAgent] = useState<AgentProfile | null>(null);

  const handleAuthenticated = (token: string, profile: AgentProfile) => {
    setAuthToken(token);
    setAgent(profile);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAgent(null);
  };

  if (!agent) {
    return <AuthFlow onAuthenticated={handleAuthenticated} />;
  }

  return <AgentPortal agent={agent} onLogout={handleLogout} />;
}
