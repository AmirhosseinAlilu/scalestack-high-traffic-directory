import React from 'react';
import {
  Activity,
  Bookmark,
  Layers,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserCheck,
} from 'lucide-react';
import { ContentType, CurrentUser, TelemetrySnapshot } from '../types/platform';

interface HeaderProps {
  activeContentType: ContentType;
  onlyBookmarked: boolean;
  bookmarkedCount: number;
  onSelectContentType: (type: ContentType) => void;
  onToggleBookmarkedView: () => void;
  onOpenQuickSearch: () => void;
  onOpenCreateModal: () => void;
  isHudOpen: boolean;
  onToggleHud: () => void;
  isDark: boolean;
  onToggleDark: () => void;
  telemetry: TelemetrySnapshot;
  currentUser: CurrentUser;
  onOpenAuthModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeContentType,
  onlyBookmarked,
  bookmarkedCount,
  onSelectContentType,
  onToggleBookmarkedView,
  onOpenQuickSearch,
  onOpenCreateModal,
  isHudOpen,
  onToggleHud,
  isDark,
  onToggleDark,
  telemetry,
  currentUser,
  onOpenAuthModal,
}) => {
  const navItems: { id: ContentType; label: string }[] = [
    { id: 'all', label: 'All Feed' },
    { id: 'article', label: 'Engineering Deep-Dives' },
    { id: 'classified', label: 'Roles & Contracts' },
    { id: 'product', label: 'Developer Tools' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
      {/* Tier 1: Main Brand Wordmark & Top Action Controls */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left Zone: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectContentType('all');
            }}
            className="flex items-center gap-2.5 text-slate-900 dark:text-white font-extrabold text-base sm:text-lg tracking-tight whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-600 rounded-md"
          >
            <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Layers className="w-4 h-4" />
            </span>
            <span>ScaleStack</span>
          </a>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60">
            <Sparkles className="w-3 h-3 text-indigo-500" />
            <span>High-Traffic v1.0</span>
          </span>
        </div>

        {/* Right Zone: Action Buttons (Search, HUD, DarkMode, User Profile, New Post) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search Trigger (Ctrl+K) */}
          <button
            type="button"
            onClick={onOpenQuickSearch}
            aria-label="Quick Search (Ctrl+K)"
            title="Quick Search (Ctrl+K)"
            className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden xl:inline">Quick Search</span>
            <kbd
              dir="ltr"
              className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 rounded border border-slate-200 dark:border-slate-700"
            >
              Ctrl+K
            </kbd>
          </button>

          {/* Performance & Cache DevTools Toggle */}
          <button
            type="button"
            onClick={onToggleHud}
            aria-expanded={isHudOpen}
            title="Toggle Live Redis Cache & SQL N+1 Telemetry HUD"
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isHudOpen
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-indigo-950/90 dark:text-indigo-200 dark:border-indigo-700/80'
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
            }`}
          >
            <Activity
              className={`w-3.5 h-3.5 ${
                telemetry.eloquentMode === 'n_plus_one'
                  ? 'text-rose-500'
                  : telemetry.cacheStatus === 'HIT'
                  ? 'text-emerald-400'
                  : 'text-amber-400'
              }`}
            />
            <span className="hidden xl:inline">Cache &amp; SQL HUD</span>
            <span className="hidden xs:inline xl:hidden">HUD</span>
            <span
              dir="ltr"
              className={`px-1 sm:px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-mono tabular-nums ${
                telemetry.cacheStatus === 'HIT'
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              }`}
            >
              {telemetry.responseTimeMs}ms
            </span>
          </button>

          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Light Mode' : 'Dark Mode'}
            className="p-1.5 sm:p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* User Auth & RBAC Persona Switcher Trigger */}
          <button
            type="button"
            onClick={onOpenAuthModal}
            title={`Active user: ${currentUser.name} (${
              currentUser.role === 'admin'
                ? 'Admin'
                : currentUser.role === 'author'
                ? 'Author'
                : 'Guest'
            }) — Click to switch account or sign in`}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              currentUser.role === 'admin'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800'
                : currentUser.role === 'author'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white ${
                currentUser.role === 'admin'
                  ? 'bg-indigo-600'
                  : currentUser.role === 'author'
                  ? 'bg-emerald-600'
                  : 'bg-slate-500'
              }`}
            >
              {currentUser.role === 'admin' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : currentUser.role === 'author' ? (
                <UserCheck className="w-3.5 h-3.5" />
              ) : (
                <User className="w-3.5 h-3.5" />
              )}
            </span>
            <span className="hidden lg:inline font-semibold">
              {currentUser.name}
            </span>
            <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-medium">
              {currentUser.role === 'admin'
                ? 'Admin'
                : currentUser.role === 'author'
                ? 'Author'
                : 'Guest'}
            </span>
          </button>

          {/* Primary Action: Create Post / Listing */}
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden md:inline">Publish Entry</span>
            <span className="hidden xs:inline md:hidden">Publish</span>
            <span className="xs:hidden">New</span>
          </button>
        </div>
      </div>

      {/* Tier 2: Dedicated Full-Width Navigation & Category Tabs Strip */}
      <nav
        aria-label="Primary content categories and bookmarks"
        className="w-full border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60"
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-11 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = !onlyBookmarked && activeContentType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectContentType(item.id)}
                className={`px-3.5 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0 mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onToggleBookmarkedView}
            className={`px-3.5 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
              onlyBookmarked
                ? 'bg-amber-500 text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved ({bookmarkedCount})</span>
          </button>
        </div>
      </nav>
    </header>
  );
};
