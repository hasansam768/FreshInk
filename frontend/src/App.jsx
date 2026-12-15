import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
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

const VIEW_TO_PATH = {
  'reader-home': '/home',
  explore: '/explore',
  'my-library': '/library',
  'book-reader': '/read/2',
  profile: '/profile',
  'writer-dashboard': '/dashboard',
  'writer-books': '/my-stories',
  'writer-analytics': '/analytics',
  'writer-insights': '/insights',
  'writer-comments': '/comments',
  'writer-profile': '/writer-profile',
};

const WRITER_PATH_PREFIXES = [
  '/dashboard',
  '/my-stories',
  '/analytics',
  '/insights',
  '/comments',
  '/writer-profile',
];

export default function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('freshink_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [dataCounts, setDataCounts] = useState({ books: 0, users: 0, interactions: 0, analytics: 0 });
  const [refreshKey, setRefreshKey] = useState(0);

  // Derive active workspace mode directly from the current URL path
  const isWriterRoute = WRITER_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const appMode = isWriterRoute ? 'writer' : 'reader';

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

  const navigateToView = (target) => {
    if (!target) return;
    if (target.startsWith('/')) {
      navigate(target);
      return;
    }
    navigate(VIEW_TO_PATH[target] || '/home');
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('freshink_user', JSON.stringify(user));
    } catch {}
    navigate('/home');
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
    try {
      localStorage.removeItem('freshink_user');
    } catch {}
    navigate('/');
  };

  const handleSwitchMode = () => {
    if (appMode === 'reader') {
      navigate(pathname === '/profile' ? '/writer-profile' : '/dashboard');
    } else {
      navigate(pathname === '/writer-profile' ? '/profile' : '/home');
    }
  };

  const handleSelectBookReader = (bookId) => {
    navigate(`/read/${bookId}`);
  };

  const handleSelectBookAnalytics = (bookId) => {
    if (!bookId || bookId === 'all') {
      navigate('/analytics');
    } else {
      navigate(`/analytics/${bookId}`);
    }
  };

  const handleSearchSubmit = () => {
    navigate(appMode === 'reader' ? '/explore' : '/my-stories');
  };

  // Root URL "/" and "/login" always render the unified Login Page
  if (pathname === '/' || pathname === '/login') {
    return (
      <LoginPage
        currentUser={currentUser}
        onContinueSession={currentUser ? () => navigate('/home') : null}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  // Require login for all application pages
  if (!currentUser) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f4faf8] text-[#0f2926] font-sans">
      {/* Left Navigation Sidebar */}
      <Sidebar
        appMode={appMode}
        onNavigate={navigateToView}
        onSwitchMode={handleSwitchMode}
      />

      {/* Right Main Area: Top Navbar + URL-routed Views */}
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
          onOpenProfile={() => navigate(appMode === 'writer' ? '/writer-profile' : '/profile')}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 flex flex-col overflow-hidden">
          <Routes>
            {/* Reader Mode Routes */}
            <Route
              path="/home"
              element={
                <ReaderHome
                  currentUser={currentUser}
                  searchQuery={searchQuery}
                  onSelectBook={handleSelectBookReader}
                  onNavigate={navigateToView}
                />
              }
            />
            <Route
              path="/explore"
              element={
                <ExploreBooks
                  searchQuery={searchQuery}
                  onSelectBook={handleSelectBookReader}
                />
              }
            />
            <Route
              path="/library"
              element={
                <MyLibrary
                  currentUser={currentUser}
                  onSelectBook={handleSelectBookReader}
                  onNavigate={navigateToView}
                />
              }
            />
            <Route
              path="/read/:bookId"
              element={
                <BookReader
                  currentUser={currentUser}
                  onSelectBook={handleSelectBookReader}
                  onBack={() => navigate(-1)}
                />
              }
            />
            <Route
              path="/profile"
              element={
                <ProfilePage
                  currentUser={currentUser}
                  appMode="reader"
                  onSwitchMode={handleSwitchMode}
                  onUserUpdated={handleUserUpdated}
                  onSignOut={handleSignOut}
                  onSelectBook={handleSelectBookReader}
                  onNavigate={navigateToView}
                />
              }
            />

            {/* Writer Mode Routes */}
            <Route
              path="/dashboard"
              element={
                <WriterDashboard
                  currentUser={currentUser}
                  searchQuery={searchQuery}
                  onNavigate={navigateToView}
                  onSelectBookAnalytics={handleSelectBookAnalytics}
                  onSelectBookReader={handleSelectBookReader}
                  onOpenPublishModal={() => setIsPublishModalOpen(true)}
                  refreshKey={refreshKey}
                />
              }
            />
            <Route
              path="/my-stories"
              element={
                <WriterBooks
                  currentUser={currentUser}
                  searchQuery={searchQuery}
                  onSelectBookAnalytics={handleSelectBookAnalytics}
                  onSelectBookReader={handleSelectBookReader}
                  onOpenPublishModal={() => setIsPublishModalOpen(true)}
                  refreshKey={refreshKey}
                />
              }
            />
            <Route
              path="/analytics"
              element={
                <WriterAnalytics
                  currentUser={currentUser}
                  onSelectBook={handleSelectBookAnalytics}
                />
              }
            />
            <Route
              path="/analytics/:bookId"
              element={
                <WriterAnalytics
                  currentUser={currentUser}
                  onSelectBook={handleSelectBookAnalytics}
                />
              }
            />
            <Route
              path="/insights"
              element={
                <WriterInsights
                  currentUser={currentUser}
                  onNavigate={navigateToView}
                  onOpenPublishModal={() => setIsPublishModalOpen(true)}
                />
              }
            />
            <Route
              path="/comments"
              element={
                <WriterComments
                  currentUser={currentUser}
                  searchQuery={searchQuery}
                  onSelectBookReader={handleSelectBookReader}
                />
              }
            />
            <Route
              path="/writer-profile"
              element={
                <ProfilePage
                  currentUser={currentUser}
                  appMode="writer"
                  onSwitchMode={handleSwitchMode}
                  onUserUpdated={handleUserUpdated}
                  onSignOut={handleSignOut}
                  onSelectBook={handleSelectBookReader}
                  onNavigate={navigateToView}
                />
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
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
