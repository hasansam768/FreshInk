import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import ReaderHome from './pages/ReaderHome';
import ExploreBooks from './pages/ExploreBooks';
import MyLibrary from './pages/MyLibrary';
import BookReader from './pages/BookReader';
import WriterDashboard from './pages/WriterDashboard';
import WriterBooks from './pages/WriterBooks';
import WriterAnalytics from './pages/WriterAnalytics';
import WriterInsights from './pages/WriterInsights';
import WriterComments from './pages/WriterComments';
import ProfilePage from './pages/ProfilePage';
import DataImporterModal from './components/DataImporterModal';
import PublishStoryModal from './components/PublishStoryModal';
import { api } from './services/api';

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('freshink_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [appMode, setAppMode] = useState('reader'); // 'reader' | 'writer'
  const [currentView, setCurrentView] = useState('reader-home');
  const [previousView, setPreviousView] = useState('reader-home');
  const [selectedBookId, setSelectedBookId] = useState('b2');
  const [analyticsBookId, setAnalyticsBookId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [dataCounts, setDataCounts] = useState({ books: 0, users: 0, interactions: 0, analytics: 0 });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (currentUser) {
      fetchStats();
    }
  }, [currentUser?.user_id]);

  const fetchStats = async () => {
    try {
      const res = await api.getDataStats();
      if (res?.success && res.counts) {
        setDataCounts(res.counts);
      }
    } catch (err) {
      console.warn('Could not fetch dataset stats');
    }
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setAppMode('reader');
    setCurrentView('reader-home');
    try {
      localStorage.setItem('freshink_user', JSON.stringify(user));
    } catch {}
  };

  const handleUserUpdated = (user) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('freshink_user', JSON.stringify(user));
    } catch {}
  };

  const handleSignOut = () => {
    setCurrentUser(null);
    setSearchQuery('');
    setAppMode('reader');
    setCurrentView('reader-home');
    try {
      localStorage.removeItem('freshink_user');
    } catch {}
  };

  const handleSwitchMode = () => {
    if (appMode === 'reader') {
      setAppMode('writer');
      if (currentView !== 'profile') {
        setCurrentView('writer-dashboard');
      }
    } else {
      setAppMode('reader');
      if (currentView !== 'profile') {
        setCurrentView('reader-home');
      }
    }
  };

  const handleSelectBookReader = (bookId) => {
    setPreviousView(currentView);
    setSelectedBookId(bookId);
    setAppMode('reader');
    setCurrentView('book-reader');
  };

  const handleSelectBookAnalytics = (bookId) => {
    setAnalyticsBookId(bookId || 'all');
    setAppMode('writer');
    setCurrentView('writer-analytics');
  };

  const handleSearchSubmit = () => {
    if (appMode === 'reader') {
      setCurrentView('explore');
    } else {
      setCurrentView('writer-books');
    }
  };

  // Unified Login Page for both Reader and Writer
  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f4faf8] text-[#0f2926] font-sans">
      {/* Left Navigation Sidebar */}
      <Sidebar
        appMode={appMode}
        currentView={currentView}
        setCurrentView={setCurrentView}
        onSwitchMode={handleSwitchMode}
      />

      {/* Right Main Area: Top Navbar + Active View */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar
          appMode={appMode}
          onSwitchMode={handleSwitchMode}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={handleSearchSubmit}
          onOpenDataModal={() => setIsDataModalOpen(true)}
          dataCounts={dataCounts}
          currentUser={currentUser}
          onOpenProfile={() => setCurrentView('profile')}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 flex flex-col overflow-hidden">
          {currentView === 'reader-home' && (
            <ReaderHome
              currentUser={currentUser}
              searchQuery={searchQuery}
              onSelectBook={handleSelectBookReader}
              onNavigate={setCurrentView}
            />
          )}

          {currentView === 'explore' && (
            <ExploreBooks
              searchQuery={searchQuery}
              onSelectBook={handleSelectBookReader}
            />
          )}

          {currentView === 'my-library' && (
            <MyLibrary
              currentUser={currentUser}
              onSelectBook={handleSelectBookReader}
              onNavigate={setCurrentView}
            />
          )}

          {currentView === 'book-reader' && (
            <BookReader
              bookId={selectedBookId}
              currentUser={currentUser}
              onSelectBook={handleSelectBookReader}
              onBack={() =>
                setCurrentView(
                  previousView && previousView !== 'book-reader' ? previousView : 'reader-home'
                )
              }
            />
          )}

          {currentView === 'writer-dashboard' && (
            <WriterDashboard
              currentUser={currentUser}
              searchQuery={searchQuery}
              onNavigate={setCurrentView}
              onSelectBookAnalytics={handleSelectBookAnalytics}
              onSelectBookReader={handleSelectBookReader}
              onOpenPublishModal={() => setIsPublishModalOpen(true)}
              refreshKey={refreshKey}
            />
          )}

          {currentView === 'writer-books' && (
            <WriterBooks
              searchQuery={searchQuery}
              onSelectBookAnalytics={handleSelectBookAnalytics}
              onSelectBookReader={handleSelectBookReader}
              onOpenPublishModal={() => setIsPublishModalOpen(true)}
              refreshKey={refreshKey}
            />
          )}

          {currentView === 'writer-analytics' && (
            <WriterAnalytics
              selectedBookId={analyticsBookId}
              onSelectBook={(id) => setAnalyticsBookId(id)}
            />
          )}

          {currentView === 'writer-insights' && (
            <WriterInsights onNavigate={setCurrentView} />
          )}

          {currentView === 'writer-comments' && (
            <WriterComments
              searchQuery={searchQuery}
              onSelectBookReader={handleSelectBookReader}
            />
          )}

          {currentView === 'profile' && (
            <ProfilePage
              currentUser={currentUser}
              appMode={appMode}
              onSwitchMode={handleSwitchMode}
              onUserUpdated={handleUserUpdated}
              onSignOut={handleSignOut}
              onSelectBook={handleSelectBookReader}
              onNavigate={setCurrentView}
            />
          )}
        </main>
      </div>

      {/* Dataset Management Modal */}
      <DataImporterModal
        isOpen={isDataModalOpen}
        onClose={() => setIsDataModalOpen(false)}
        dataCounts={dataCounts}
        onDataUpdated={() => {
          fetchStats();
          setRefreshKey((k) => k + 1);
        }}
      />

      {/* Publish Story Modal */}
      <PublishStoryModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        currentUser={currentUser}
        onPublished={() => {
          fetchStats();
          setRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
}
