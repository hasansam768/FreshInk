import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Home,
  Compass,
  BookMarked,
  User,
  LayoutDashboard,
  BookOpen,
  BarChart3,
  Lightbulb,
  MessageSquare,
  ArrowRight,
  PenTool,
  Sparkles,
} from 'lucide-react';
import { FreshInkLogo, BotanicalLeavesCorner } from './BotanicalDecor';

export default function Sidebar({
  appMode,
  onNavigate,
  onSwitchMode,
}) {
  const { pathname } = useLocation();

  const readerNav = [
    { path: '/home', label: 'Home', icon: Home },
    { path: '/explore', label: 'Explore Stories', icon: Compass },
    { path: '/library', label: 'My Library', icon: BookMarked },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  const writerNav = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/my-stories', label: 'My Stories', icon: BookOpen },
    { path: '/analytics', label: 'Analytics', icon: BarChart3 },
    { path: '/insights', label: 'Apriori Insights', icon: Lightbulb },
    { path: '/comments', label: 'Comments', icon: MessageSquare },
    { path: '/writer-profile', label: 'Profile', icon: User },
  ];

  const navItems = appMode === 'writer' ? writerNav : readerNav;

  return (
    <aside className="w-20 md:w-64 bg-white border-r border-[#dcebe6] flex flex-col justify-between p-4 select-none relative overflow-hidden shrink-0">
      <BotanicalLeavesCorner className="absolute bottom-0 left-0 w-44 h-28 opacity-65" />

      <div className="space-y-6 relative z-10">
        {/* Brand Logo */}
        <button
          onClick={() => onNavigate(appMode === 'writer' ? '/dashboard' : '/home')}
          className="px-1.5 pt-1 text-left w-full"
        >
          <div className="hidden md:block">
            <FreshInkLogo size="md" />
          </div>
          <div className="md:hidden flex justify-center">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0f6b63] to-[#14b8a6] flex items-center justify-center text-white font-bold text-sm">
              FI
            </div>
          </div>
        </button>

        {/* Workspace Badge */}
        <div className="hidden md:flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#f4faf8] border border-[#e3f0ec] text-[11px] font-semibold text-[#5b7370]">
          <span>Workspace</span>
          <span className="text-[#0f6b63] flex items-center space-x-1">
            {appMode === 'writer' ? <PenTool className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
            <span>{appMode === 'writer' ? 'Writer Studio' : 'Reader Mode'}</span>
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isReadSubroute = item.path === '/explore' && pathname.startsWith('/read/');
            const isAnalyticsSubroute = item.path === '/analytics' && pathname.startsWith('/analytics/');

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => {
                  const active = isActive || isReadSubroute || isAnalyticsSubroute;
                  return `w-full flex items-center justify-center md:justify-start md:space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#e5f4ef] text-[#0f6b63] shadow-sm'
                      : 'text-[#5b7370] hover:text-[#0f2926] hover:bg-[#f4faf8]'
                  }`;
                }}
                title={item.label}
              >
                {({ isActive }) => {
                  const active = isActive || isReadSubroute || isAnalyticsSubroute;
                  return (
                    <>
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0f6b63]' : 'text-[#6c8480]'}`} />
                      <span className="hidden md:inline">{item.label}</span>
                    </>
                  );
                }}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Mode Switcher Card */}
      <div className="relative z-10 pt-4">
        <div className="hidden md:block p-4 rounded-2xl bg-[#f2faf7] border border-[#d6ebe4] space-y-2.5 shadow-card">
          <div>
            <div className="text-xs font-bold text-[#0f2926]">
              {appMode === 'reader' ? 'Switch to Writer' : 'Switch to Reader'}
            </div>
            <p className="text-[11px] text-[#5b7370] mt-0.5 leading-snug">
              {appMode === 'reader'
                ? 'Publish stories and explore Apriori reader insights.'
                : 'Discover fairly ranked stories tailored to your cluster.'}
            </p>
          </div>
          <button
            onClick={onSwitchMode}
            className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#0f6b63] text-[#0f6b63] hover:text-white border border-[#cce3dc] text-xs font-semibold transition-all flex items-center justify-between shadow-sm"
          >
            <span>{appMode === 'reader' ? 'Go to Writer Mode' : 'Go to Reader Mode'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact mobile mode toggle */}
        <button
          onClick={onSwitchMode}
          className="md:hidden w-full p-2.5 rounded-xl bg-[#e6f4f0] text-[#0f6b63] flex items-center justify-center"
          title={appMode === 'reader' ? 'Switch to Writer Mode' : 'Switch to Reader Mode'}
        >
          <PenTool className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
