import React from 'react';
import { Search, Database, LogOut, ArrowRightLeft, User } from 'lucide-react';

export default function Navbar({
  appMode,
  onSwitchMode,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onOpenDataModal,
  dataCounts,
  currentUser,
  onOpenProfile,
  onSignOut,
}) {
  const initials = currentUser?.user_id ? currentUser.user_id.replace('user_', 'U') : 'U';

  return (
    <header className="h-16 bg-white/95 backdrop-blur-md border-b border-[#dcebe6] px-6 flex items-center justify-between shrink-0 z-20">
      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (onSearchSubmit) onSearchSubmit();
        }}
        className="flex-1 max-w-md"
      >
        <div className="relative">
          <Search className="w-4 h-4 text-[#6c8480] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              appMode === 'writer'
                ? 'Search catalog stories, genres, or authors...'
                : 'Search stories, authors, or genres...'
            }
            className="w-full pl-10 pr-4 py-2 rounded-full bg-[#f4faf8] border border-[#dcebe6] text-xs text-[#0f2926] placeholder-[#7f9692] focus:outline-none focus:border-[#0f6b63] focus:bg-white transition-all"
          />
        </div>
      </form>

      {/* Right Actions */}
      <div className="flex items-center space-x-3 ml-4">
        {/* Quick Mode Switch Pill */}
        <button
          onClick={onSwitchMode}
          className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-[#eef7f4] hover:bg-[#e1f1ec] text-[#0f6b63] border border-[#cde4dd] text-xs font-semibold transition-all"
          title="Switch between Reader and Writer workspace"
        >
          <ArrowRightLeft className="w-3.5 h-3.5" />
          <span>{appMode === 'reader' ? 'Reader Mode' : 'Writer Mode'}</span>
        </button>

        {/* Data Manager Trigger */}
        <button
          onClick={onOpenDataModal}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#f4faf8] text-[#395551] border border-[#dcebe6] text-xs font-semibold transition-all"
          title="Manage MongoDB Dataset & Run Clustering Pipeline"
        >
          <Database className="w-3.5 h-3.5 text-[#0f6b63]" />
          <span className="hidden md:inline">Dataset</span>
          {dataCounts && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#e6f4f0] text-[#0f6b63] text-[10px] font-bold">
              {dataCounts.books}
            </span>
          )}
        </button>

        {/* Profile Pill */}
        <button
          onClick={onOpenProfile}
          className="flex items-center space-x-2 pl-2 border-l border-[#dcebe6] hover:opacity-85 transition-opacity"
          title="Open Profile Page"
        >
          <div className="w-8 h-8 rounded-full bg-[#0f6b63] text-white flex items-center justify-center text-xs font-bold shadow-sm">
            {initials}
          </div>
          <div className="hidden lg:flex flex-col text-left">
            <span className="text-xs font-bold text-[#0f2926] leading-tight">
              {currentUser?.user_id}
            </span>
            <span className="text-[10px] text-[#0f6b63] font-medium leading-tight">
              {currentUser?.preferred_genre || 'Member'}
            </span>
          </div>
        </button>

        {/* Sign Out */}
        <button
          onClick={onSignOut}
          className="p-2 rounded-full text-[#5b7370] hover:text-rose-600 hover:bg-rose-50 transition-colors"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
