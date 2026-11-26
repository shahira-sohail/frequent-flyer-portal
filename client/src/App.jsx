import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/layout/Header.jsx';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { OfflineBanner } from './components/layout/OfflineBanner.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { MembersPage } from './pages/MembersPage.jsx';
import { MemberDetailPage } from './pages/MemberDetailPage.jsx';
import { Modal } from './components/common/Modal.jsx';
import { MemberForm } from './components/members/MemberForm.jsx';
import { api } from './services/api.js';
import { logAnalytics } from './utils/analytics.js';
import './styles/global.css';

export function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Monitor network connectivity & heartbeat
  const checkConnection = useCallback(async () => {
    try {
      await api.checkHealth();
      setIsOnline(true);
    } catch (_) {
      setIsOnline(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      checkConnection();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial and periodic heartbeat
    checkConnection();
    const interval = setInterval(checkConnection, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [checkConnection]);

  const handleNavigateToMemberDetail = (member) => {
    setSelectedMemberId(member._id);
    setCurrentTab('member-detail');
  };

  const handleGlobalRegisterSubmit = async (payload) => {
    await api.createMember(payload);
    logAnalytics('Member Registered via Global Nav');
    setIsRegisterModalOpen(false);
    setRefreshTrigger((prev) => prev + 1);
    setCurrentTab('members');
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <Header
        isOnline={isOnline}
      />

      <OfflineBanner
        isOffline={!isOnline}
        errorMessage="Network disconnection detected or airline server unreachable. Some actions may be unavailable."
        onRetry={checkConnection}
      />

      <div className="app-body">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            setCurrentTab(tab);
            if (tab !== 'member-detail') setSelectedMemberId(null);
          }}
        />

        <main className="app-main" id="main-content" tabIndex={-1}>
          {currentTab === 'dashboard' && (
            <DashboardPage
              key={`dash-${refreshTrigger}`}
              onNavigateToMembers={() => setCurrentTab('members')}
              onRegisterMember={() => setIsRegisterModalOpen(true)}
            />
          )}

          {currentTab === 'members' && (
            <MembersPage
              key={`members-${refreshTrigger}`}
              onViewMember={handleNavigateToMemberDetail}
            />
          )}

          {currentTab === 'member-detail' && selectedMemberId && (
            <MemberDetailPage
              memberId={selectedMemberId}
              onBack={() => {
                setCurrentTab('members');
                setSelectedMemberId(null);
              }}
            />
          )}
        </main>
      </div>

      {isRegisterModalOpen && (
        <Modal
          isOpen={isRegisterModalOpen}
          title="Register New Frequent Flyer Member"
          onClose={() => setIsRegisterModalOpen(false)}
        >
          <MemberForm
            onSubmit={handleGlobalRegisterSubmit}
            onCancel={() => setIsRegisterModalOpen(false)}
          />
        </Modal>
      )}
    </div>
  );
}

export default App;
