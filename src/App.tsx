import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSearch,
  KeyRound,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AuthModal, GUEST_USER } from './components/AuthModal';
import { CachedSidebar } from './components/CachedSidebar';
import { CreatePostModal } from './components/CreatePostModal';
import { FilterEngineBar } from './components/FilterEngineBar';
import { Header } from './components/Header';
import { PerformanceHud } from './components/PerformanceHud';
import { PostDetailModal } from './components/PostDetailModal';
import { PostFeedCard } from './components/PostFeedCard';
import { PostSkeleton } from './components/PostSkeleton';
import { QuickSearchModal } from './components/QuickSearchModal';
import { INITIAL_POSTS } from './data/mockPosts';
import {
  CategorySlug,
  ContentType,
  CurrentUser,
  DateRangeFilter,
  FilterState,
  PaginationMode,
  PostItem,
  QueryOptimizationMode,
  SortOption,
  TagName,
  TelemetrySnapshot,
} from './types/platform';
import {
  buildLaravelFilterParams,
  buildSimulatedLaravelApiResponse,
  createPostInLaravel,
  fetchLivePostsFromLaravel,
  fetchPostDetailFromLaravel,
  fetchSidebarWidgetsFromLaravel,
  flushLaravelRedisCache,
  logoutFromLaravel,
  setLaravelAuthToken,
} from './services/api';
import {
  buildApiQueryString,
  buildRedisCacheKey,
  buildTelemetrySnapshot,
  encodeCursor,
  filterAndSortPosts,
  formatNumber,
  paginatePosts,
} from './utils/engine';

const ITEMS_PER_PAGE = 6;

const INITIAL_FILTERS: FilterState = {
  searchQuery: '',
  contentType: 'all',
  category: 'all',
  tags: [],
  dateRange: 'all',
  sortBy: 'popular',
  onlyBookmarked: false,
};

export default function App() {
  // Theme state
  const [isDark, setIsDark] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Core data & bookmarks
  const [posts, setPosts] = useState<PostItem[]>(INITIAL_POSTS);
  const [bookmarkedIds, setBookmarkedIds] = useState<number[]>([101, 104]);
  const [apiConnectionMode, setApiConnectionMode] = useState<
    'connecting' | 'live' | 'offline_fallback'
  >('connecting');
  const [liveTelemetry, setLiveTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [liveCursor, setLiveCursor] = useState<string | null>(null);
  const [livePaginationMeta, setLivePaginationMeta] = useState<{
    nextCursor: string | null;
    prevCursor: string | null;
    hasMore: boolean;
  }>({ nextCursor: null, prevCursor: null, hasMore: false });
  const [cursorHistory, setCursorHistory] = useState<(string | null)[]>([]);
  const [backendCategories, setBackendCategories] = useState<
    Array<{ id: number; name: string; slug: string }>
  >([]);
  const [apiRetryCounter, setApiRetryCounter] = useState<number>(0);

  // Filter & Search state
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [rawSearchInput, setRawSearchInput] = useState<string>('');
  const [isDebouncing, setIsDebouncing] = useState<boolean>(false);
  const [debounceTriggerCount, setDebounceTriggerCount] = useState<number>(1);
  const [savedApiCallsCount, setSavedApiCallsCount] = useState<number>(0);

  // Pagination state
  const [paginationMode, setPaginationMode] = useState<PaginationMode>('cursor');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Performance & Cache DevTools HUD state
  const [isHudOpen, setIsHudOpen] = useState<boolean>(true);
  const [cacheEnabled, setCacheEnabled] = useState<boolean>(true);
  const [eloquentMode, setEloquentMode] = useState<QueryOptimizationMode>('eager');
  const [ttlSeconds, setTtlSeconds] = useState<number>(892); // 14:52
  const [cacheVersion, setCacheVersion] = useState<number>(1);

  // Pre-seed initial default home feed key into Redis cache so initial load is a fast HIT
  const initialCacheKey = useMemo(
    () => buildRedisCacheKey(INITIAL_FILTERS, 'cursor', 1, encodeCursor(12)),
    []
  );
  const [cachedKeys, setCachedKeys] = useState<Set<string>>(
    () => new Set([initialCacheKey])
  );
  const [lastQueryWasHit, setLastQueryWasHit] = useState<boolean>(true);
  const [isSimulatingMiss, setIsSimulatingMiss] = useState<boolean>(false);

  // Modals & Toast notification
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser>(() => GUEST_USER);
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const missTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 5500);
  };

  // Global Ctrl+K shortcut for quick search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Live TTL countdown timer (14:52 down to 00:00 then auto-renews)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setTtlSeconds((prev) => (prev > 1 ? prev - 1 : 900));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const resetPaginationState = () => {
    setCurrentPage(1);
    setLiveCursor(null);
    setCursorHistory([]);
  };

  // Debounced live search (300ms)
  useEffect(() => {
    if (rawSearchInput === filters.searchQuery) {
      setIsDebouncing(false);
      return;
    }

    setIsDebouncing(true);
    setSavedApiCallsCount((prev) => prev + 1);

    const timer = window.setTimeout(() => {
      setFilters((prev) => ({
        ...prev,
        searchQuery: rawSearchInput,
      }));
      resetPaginationState();
      setIsDebouncing(false);
      setDebounceTriggerCount((prev) => prev + 1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [rawSearchInput, filters.searchQuery]);

  // Live feed synchronization with Laravel API backend (falls back gracefully if offline)
  useEffect(() => {
    if (filters.onlyBookmarked) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    const loadLiveFeedAndSidebar = async () => {
      try {
        const [feedRes, sidebarRes] = await Promise.all([
          fetchLivePostsFromLaravel(filters, {
            cursor: paginationMode === 'cursor' ? liveCursor : null,
            perPage: ITEMS_PER_PAGE,
            eloquentMode,
            cacheEnabled,
            config: { signal: controller.signal },
          }),
          fetchSidebarWidgetsFromLaravel({ signal: controller.signal }).catch(
            () => null
          ),
        ]);

        if (!active) return;

        setApiConnectionMode('live');
        setPosts(feedRes.posts);
        setLiveTelemetry(feedRes.telemetry);
        if (typeof feedRes.meta.cache_ttl_seconds === 'number' && feedRes.meta.cache_ttl_seconds > 0) {
          setTtlSeconds(feedRes.meta.cache_ttl_seconds);
        }
        setLivePaginationMeta({
          nextCursor: feedRes.meta.pagination?.next_cursor ?? null,
          prevCursor: feedRes.meta.pagination?.prev_cursor ?? null,
          hasMore: Boolean(feedRes.meta.pagination?.next_cursor),
        });

        if (sidebarRes && sidebarRes.categories.length > 0) {
          const flatCats: Array<{ id: number; name: string; slug: string }> = [];
          for (const cat of sidebarRes.categories) {
            flatCats.push({ id: cat.id, name: cat.name, slug: cat.slug });
            if (Array.isArray(cat.children)) {
              for (const child of cat.children) {
                flatCats.push({ id: child.id, name: child.name, slug: child.slug });
              }
            }
          }
          setBackendCategories(flatCats);
        }
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        const statusCode = (err as { response?: { status?: number } })?.response?.status;
        if (!statusCode || statusCode >= 500) {
          setApiConnectionMode('offline_fallback');
          setLiveTelemetry(null);
          setPosts((prev) => (prev.length === 0 ? INITIAL_POSTS : prev));
        }
      }
    };

    loadLiveFeedAndSidebar();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    filters,
    paginationMode,
    liveCursor,
    eloquentMode,
    cacheEnabled,
    cacheVersion,
    apiRetryCounter,
  ]);

  // Filtered & sorted posts (used directly in offline mode / bookmarked view)
  const filteredPosts = useMemo(
    () =>
      apiConnectionMode === 'live' && !filters.onlyBookmarked
        ? posts
        : filterAndSortPosts(posts, filters, bookmarkedIds),
    [posts, filters, bookmarkedIds, apiConnectionMode]
  );

  // Paginated slice
  const paginated = useMemo(() => {
    if (apiConnectionMode === 'live' && !filters.onlyBookmarked) {
      return {
        items: posts,
        totalItems: posts.length,
        totalPages: 1,
        currentPage: cursorHistory.length + 1,
        nextCursor: livePaginationMeta.nextCursor,
        prevCursor: cursorHistory.length > 0 ? cursorHistory[cursorHistory.length - 1] : null,
        hasNext: livePaginationMeta.hasMore,
        hasPrev: cursorHistory.length > 0,
      };
    }
    return paginatePosts(filteredPosts, paginationMode, currentPage, ITEMS_PER_PAGE);
  }, [
    apiConnectionMode,
    filters.onlyBookmarked,
    posts,
    cursorHistory,
    livePaginationMeta,
    filteredPosts,
    paginationMode,
    currentPage,
  ]);

  const activeCursorToken = useMemo(() => {
    if (paginationMode !== 'cursor') return null;
    if (paginated.currentPage === 1) {
      return encodeCursor(12);
    }
    const firstItem = paginated.items[0];
    return firstItem ? encodeCursor(firstItem.id) : encodeCursor(12);
  }, [paginationMode, paginated.currentPage, paginated.items]);

  // Live REST API Query String
  const liveQueryString = useMemo(
    () =>
      buildApiQueryString(
        filters,
        paginationMode,
        paginated.currentPage,
        activeCursorToken
      ),
    [filters, paginationMode, paginated.currentPage, activeCursorToken]
  );

  // Current Redis Cache Key
  const currentCacheKey = useMemo(
    () =>
      buildRedisCacheKey(
        filters,
        paginationMode,
        paginated.currentPage,
        activeCursorToken
      ),
    [filters, paginationMode, paginated.currentPage, activeCursorToken]
  );

  // Evaluate Cache HIT vs MISS whenever query key or cacheEnabled changes
  const evaluateCacheForKey = (targetKey: string, isCacheOn: boolean) => {
    if (missTimerRef.current) {
      window.clearTimeout(missTimerRef.current);
    }

    if (isCacheOn && cachedKeys.has(targetKey)) {
      setIsSimulatingMiss(false);
      setLastQueryWasHit(true);
      return;
    }

    // Cache MISS or Cache OFF -> simulate 320ms database execution + skeleton loader
    setLastQueryWasHit(false);
    setIsSimulatingMiss(true);
    missTimerRef.current = window.setTimeout(() => {
      setIsSimulatingMiss(false);
      if (isCacheOn) {
        setCachedKeys((prev) => {
          const next = new Set(prev);
          next.add(targetKey);
          return next;
        });
      }
    }, 320);
  };

  // Trigger cache evaluation on filter / page changes in offline fallback mode
  const prevKeyRef = useRef<string>(currentCacheKey);
  useEffect(() => {
    if (apiConnectionMode !== 'offline_fallback') {
      return;
    }
    if (prevKeyRef.current !== currentCacheKey) {
      prevKeyRef.current = currentCacheKey;
      evaluateCacheForKey(currentCacheKey, cacheEnabled);
    }
  });

  // Build live Telemetry Snapshot (prefers real backend telemetry when connected)
  const telemetry = useMemo(
    () =>
      apiConnectionMode === 'live' && liveTelemetry
        ? liveTelemetry
        : buildTelemetrySnapshot({
            cacheEnabled,
            isCacheHit: cacheEnabled && lastQueryWasHit && !isSimulatingMiss,
            cacheKey: currentCacheKey,
            eloquentMode,
            visiblePosts: paginated.items,
            paginationMode,
            page: paginated.currentPage,
          }),
    [
      apiConnectionMode,
      liveTelemetry,
      cacheEnabled,
      lastQueryWasHit,
      isSimulatingMiss,
      currentCacheKey,
      eloquentMode,
      paginated.items,
      paginationMode,
      paginated.currentPage,
    ]
  );

  // Handlers
  const handleToggleCache = (enabled: boolean) => {
    setCacheEnabled(enabled);
    if (!enabled) {
      evaluateCacheForKey(currentCacheKey, false);
    } else {
      evaluateCacheForKey(currentCacheKey, true);
    }
  };

  const handleAuthenticated = (user: CurrentUser) => {
    setCurrentUser(user);
    showToast(
      user.role === 'admin'
        ? `Welcome back, ${user.name}. Admin privileges verified via Sanctum.`
        : `Welcome back, ${user.name}. Authenticated author session established.`
    );
  };

  const handleLogout = async () => {
    try {
      if (currentUser.token) {
        await logoutFromLaravel();
      } else {
        setLaravelAuthToken(null);
      }
    } catch {
      setLaravelAuthToken(null);
    }
    setCurrentUser(GUEST_USER);
    showToast('Signed out cleanly and revoked active Sanctum session.');
  };

  const handleOpenCreateModal = () => {
    if (currentUser.role === 'guest' || !currentUser.token) {
      showToast(
        '401 Unauthorized: Guest visitors cannot publish entries. Please sign in first.'
      );
      setIsAuthModalOpen(true);
      return;
    }
    setIsCreateModalOpen(true);
  };

  const handleFlushCache = async () => {
    if (currentUser.role !== 'admin' || !currentUser.token) {
      showToast(
        '403 Forbidden: Only authenticated admin accounts may flush server Redis caches.'
      );
      setIsAuthModalOpen(true);
      return;
    }

    try {
      await flushLaravelRedisCache();
      setCachedKeys(new Set());
      setTtlSeconds(900); // 15:00
      setCacheVersion((v) => v + 1);
      evaluateCacheForKey(currentCacheKey, cacheEnabled);
      showToast(
        'All registered server cache keys flushed via admin API; TTL countdown reset to 15:00.'
      );
    } catch {
      showToast(
        'Failed to flush server cache: ensure your admin session is active and backend API is online.'
      );
    }
  };

  const handleUpdateContentType = (contentType: ContentType) => {
    setFilters((prev) => ({
      ...prev,
      contentType,
      onlyBookmarked: false,
    }));
    resetPaginationState();
  };

  const handleUpdateCategory = (category: CategorySlug) => {
    setFilters((prev) => ({
      ...prev,
      category,
    }));
    resetPaginationState();
  };

  const handleToggleTag = (tag: TagName) => {
    setFilters((prev) => {
      const exists = prev.tags.includes(tag);
      return {
        ...prev,
        tags: exists ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
      };
    });
    resetPaginationState();
  };

  const handleUpdateDateRange = (dateRange: DateRangeFilter) => {
    setFilters((prev) => ({
      ...prev,
      dateRange,
    }));
    resetPaginationState();
  };

  const handleUpdateSort = (sortBy: SortOption) => {
    setFilters((prev) => ({
      ...prev,
      sortBy,
    }));
    resetPaginationState();
  };

  const handleResetAllFilters = () => {
    setRawSearchInput('');
    setFilters(INITIAL_FILTERS);
    resetPaginationState();
  };

  const handleToggleBookmark = (postId: number) => {
    setBookmarkedIds((prev) =>
      prev.includes(postId)
        ? prev.filter((id) => id !== postId)
        : [...prev, postId]
    );
  };

  const handleSelectPost = async (post: PostItem) => {
    setSelectedPostId(post.id);

    if (apiConnectionMode === 'live') {
      try {
        const freshPost = await fetchPostDetailFromLaravel(post.slug);
        setPosts((prev) =>
          prev.map((item) => (item.id === freshPost.id ? freshPost : item))
        );
        return;
      } catch {
        // Ignore network transient failure for reader modal
      }
    }

    setPosts((prev) =>
      prev.map((item) =>
        item.id === post.id ? { ...item, views: item.views + 1 } : item
      )
    );
  };

  const handleUpvotePost = (postId: number) => {
    setPosts((prev) =>
      prev.map((item) =>
        item.id === postId ? { ...item, upvotes: item.upvotes + 1 } : item
      )
    );
  };

  const handlePublishNewPost = async (
    newPostData: Omit<PostItem, 'id'> & { backendCategoryId?: number }
  ) => {
    if (apiConnectionMode === 'live') {
      if (!currentUser.token) {
        throw new Error('You must sign in before publishing entries to the database.');
      }

      const categoryId =
        newPostData.backendCategoryId ??
        backendCategories[0]?.id ??
        1;

      const parsedBudget = newPostData.projectBudget
        ? Number(newPostData.projectBudget.replace(/[^0-9.]/g, ''))
        : NaN;
      const budgetUsd =
        Number.isFinite(parsedBudget) && parsedBudget > 0
          ? Math.round(parsedBudget)
          : undefined;

      await createPostInLaravel({
        category_id: categoryId,
        title: newPostData.title,
        excerpt: newPostData.excerpt,
        body: newPostData.content.join('\n\n'),
        type:
          newPostData.contentType === 'classified'
            ? 'listing'
            : newPostData.contentType,
        reading_time_min: newPostData.readingTimeMinutes,
        location_city: newPostData.collaborationType,
        budget_usd: budgetUsd,
        tags: newPostData.tags.map((t) =>
          t === 'Hiring' ? 'remote-job' : t.toLowerCase()
        ),
      });

      setRawSearchInput('');
      setFilters(INITIAL_FILTERS);
      setLiveCursor(null);
      setCursorHistory([]);
      setCurrentPage(1);
      setCacheVersion((v) => v + 1);
      setTtlSeconds(900);

      showToast(
        'Entry persisted to database and cached feed keys automatically invalidated by PostObserver.'
      );
      return;
    }

    const nextId = Math.max(...posts.map((p) => p.id), 100) + 1;
    const createdPost: PostItem = {
      ...newPostData,
      id: nextId,
      author: {
        id: currentUser.id,
        name: currentUser.name,
        role:
          currentUser.role === 'admin'
            ? 'Principal Systems Architect'
            : 'Engineering Author',
        company: 'ScaleStack Cloud',
        avatarInitials: currentUser.avatarInitials,
        verified: currentUser.role === 'admin',
      },
    };

    setPosts((prev) => [createdPost, ...prev]);
    setRawSearchInput('');
    setFilters(INITIAL_FILTERS);
    setCurrentPage(1);

    if (missTimerRef.current) {
      window.clearTimeout(missTimerRef.current);
    }
    const freshHomeKey = buildRedisCacheKey(
      INITIAL_FILTERS,
      paginationMode,
      1,
      encodeCursor(12)
    );
    prevKeyRef.current = freshHomeKey;
    setCachedKeys(new Set([freshHomeKey]));
    setCacheVersion((v) => v + 1);
    setTtlSeconds(900);
    setIsSimulatingMiss(false);
    setLastQueryWasHit(false);

    showToast(
      'Entry added in offline fallback mode. Start the Laravel API backend for persistent database storage.'
    );
  };

  const selectedPost = useMemo(
    () => posts.find((p) => p.id === selectedPostId) ?? null,
    [posts, selectedPostId]
  );

  // Live Laravel Axios Filter Params & Simulated API Response Meta (from services/api.ts)
  const laravelFilterParams = useMemo(
    () =>
      buildLaravelFilterParams(filters, {
        cursor: activeCursorToken,
        page: paginated.currentPage,
        perPage: ITEMS_PER_PAGE,
        paginationMode,
        eloquentMode,
        cacheEnabled,
      }),
    [
      filters,
      activeCursorToken,
      paginated.currentPage,
      paginationMode,
      eloquentMode,
      cacheEnabled,
    ]
  );

  const laravelApiEnvelope = useMemo(
    () =>
      buildSimulatedLaravelApiResponse(
        paginated.items,
        telemetry,
        paginated.nextCursor,
        paginated.prevCursor
      ),
    [paginated.items, telemetry, paginated.nextCursor, paginated.prevCursor]
  );

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sticky Top Header */}
      <Header
        activeContentType={filters.contentType}
        onlyBookmarked={Boolean(filters.onlyBookmarked)}
        bookmarkedCount={bookmarkedIds.length}
        onSelectContentType={handleUpdateContentType}
        onToggleBookmarkedView={() => {
          setFilters((prev) => ({
            ...prev,
            onlyBookmarked: !prev.onlyBookmarked,
          }));
          setCurrentPage(1);
        }}
        onOpenQuickSearch={() => setIsQuickSearchOpen(true)}
        onOpenCreateModal={handleOpenCreateModal}
        isHudOpen={isHudOpen}
        onToggleHud={() => setIsHudOpen((prev) => !prev)}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
        telemetry={telemetry}
        currentUser={currentUser}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
      />

      {/* Module B: Interactive Performance, Redis Cache & N+1 Inspector HUD */}
      <PerformanceHud
        isOpen={isHudOpen}
        cacheEnabled={cacheEnabled}
        onToggleCache={handleToggleCache}
        onFlushCache={handleFlushCache}
        ttlSeconds={ttlSeconds}
        cachedKeysCount={cachedKeys.size}
        eloquentMode={eloquentMode}
        onChangeEloquentMode={setEloquentMode}
        paginationMode={paginationMode}
        onChangePaginationMode={(mode) => {
          setPaginationMode(mode);
          setCurrentPage(1);
        }}
        telemetry={telemetry}
        isSimulatingMiss={isSimulatingMiss}
        laravelFilterParams={laravelFilterParams}
        laravelMetaPayload={laravelApiEnvelope.meta}
      />

      {/* Cache Invalidation / System Notification Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="cache-invalidation-toast"
          className="max-w-[1400px] w-full mx-auto px-4 sm:px-6 pt-4"
        >
          <div className="p-3.5 rounded-xl bg-emerald-900 text-emerald-50 border border-emerald-700 shadow-lg flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-emerald-800 text-emerald-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Editorial Intro & Platform Architecture Strip */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              High-Traffic Engineering Directory, Content Hub &amp; Live Telemetry
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              In-depth software architecture articles, verified remote engineering roles, and developer tools powered by multi-layer Redis caching and eager-loaded SQL pipelines
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span
              className={`px-2 py-0.5 rounded-md font-semibold border ${
                apiConnectionMode === 'live'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
              }`}
            >
              {apiConnectionMode === 'live' ? (
                'Connected to Live Laravel API'
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setApiConnectionMode('connecting');
                    setApiRetryCounter((c) => c + 1);
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Offline Demo Mode (Retry Server Connection)
                </button>
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Cache State:{' '}
              <strong className="text-slate-900 dark:text-white">
                {telemetry.cacheStatus === 'HIT'
                  ? 'Redis HIT'
                  : telemetry.cacheStatus === 'MISS'
                  ? 'Database MISS'
                  : 'Direct DB'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              ORM Strategy:{' '}
              <strong
                className={
                  eloquentMode === 'eager'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }
              >
                {eloquentMode === 'eager' ? 'Eager Loading (2Q)' : 'N+1 Detected (26Q)'}
              </strong>
            </span>
          </div>
        </div>

        {/* Module A: Multi-Faceted Search & Instant Filter Engine */}
        <FilterEngineBar
          rawSearchInput={rawSearchInput}
          onRawSearchChange={setRawSearchInput}
          isDebouncing={isDebouncing}
          debounceTriggerCount={debounceTriggerCount}
          savedApiCallsCount={savedApiCallsCount}
          filters={filters}
          onUpdateContentType={handleUpdateContentType}
          onUpdateCategory={handleUpdateCategory}
          onToggleTag={handleToggleTag}
          onUpdateDateRange={handleUpdateDateRange}
          onUpdateSort={handleUpdateSort}
          onResetAllFilters={handleResetAllFilters}
          liveQueryString={liveQueryString}
          totalMatchingCount={filteredPosts.length}
        />

        {/* Two-Column Content Grid: Feed (8 cols) + Cached Sidebar Widgets (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Feed Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Feed Status Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-bold text-slate-900 dark:text-white">
                  {filters.onlyBookmarked
                    ? 'Your Saved Bookmarks'
                    : 'Live Technical Content & Directory Feed'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Showing {formatNumber(paginated.items.length)} of{' '}
                  {formatNumber(filteredPosts.length)} entries
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Database className="w-3.5 h-3.5 text-indigo-500" />
                <span className="tabular-nums">
                  Active Pagination:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {paginationMode === 'cursor'
                      ? `Cursor Seek (Page ${paginated.currentPage} of ${paginated.totalPages})`
                      : `Page ${paginated.currentPage} of ${paginated.totalPages}`}
                  </strong>
                </span>
              </div>
            </div>

            {/* Skeleton Loader on Cache MISS vs Populated Cards vs Empty State */}
            {isSimulatingMiss ? (
              <PostSkeleton count={4} />
            ) : paginated.items.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
                <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 mx-auto flex items-center justify-center">
                  <FileSearch className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  No directory entries matched your active filters
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  Your current combination of domain, multi-select tags, or date window returned zero results. Reset filters to view the full directory.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Filters</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {paginated.items.map((post) => (
                  <PostFeedCard
                    key={post.id}
                    post={post}
                    isBookmarked={bookmarkedIds.includes(post.id)}
                    onToggleBookmark={handleToggleBookmark}
                    onSelectPost={handleSelectPost}
                    onSelectTag={handleToggleTag}
                    selectedTags={filters.tags}
                  />
                ))}
              </div>
            )}

            {/* Pagination Footer: Supports both Cursor-Based and Standard Numbered Pagination */}
            {filteredPosts.length > 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {paginationMode === 'cursor' ? (
                  <>
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Cursor-Based Seek Method Pagination</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        WHERE id &lt; decoded_cursor ORDER BY id DESC LIMIT {ITEMS_PER_PAGE} (O(1) Index Lookup)
                      </div>
                    </div>

                    <div className="flex flex-col xs:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        disabled={!paginated.hasPrev}
                        onClick={() => {
                          if (apiConnectionMode === 'live') {
                            const prev = cursorHistory[cursorHistory.length - 1] ?? null;
                            setCursorHistory((h) => h.slice(0, -1));
                            setLiveCursor(prev);
                          } else {
                            setCurrentPage((p) => Math.max(1, p - 1));
                          }
                        }}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </button>

                      <button
                        type="button"
                        disabled={!paginated.hasNext}
                        onClick={() => {
                          if (apiConnectionMode === 'live') {
                            setCursorHistory((h) => [...h, liveCursor]);
                            setLiveCursor(livePaginationMeta.nextCursor);
                          } else {
                            setCurrentPage((p) =>
                              Math.min(paginated.totalPages, p + 1)
                            );
                          }
                        }}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Standard Offset-Based Numbered Pagination
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        LIMIT {ITEMS_PER_PAGE} OFFSET {(paginated.currentPage - 1) * ITEMS_PER_PAGE}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      {Array.from({ length: paginated.totalPages }).map(
                        (_, idx) => {
                          const pNum = idx + 1;
                          const isCurrent = pNum === paginated.currentPage;
                          return (
                            <button
                              key={pNum}
                              type="button"
                              onClick={() => setCurrentPage(pNum)}
                              className={`w-8 h-8 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {pNum}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Module C: Cached Sidebar Widgets */}
          <div className="lg:col-span-4">
            <CachedSidebar
              posts={posts}
              activeCategory={filters.category}
              onSelectCategory={handleUpdateCategory}
              onSelectPost={handleSelectPost}
              cacheVersion={cacheVersion}
            />
          </div>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            ScaleStack — High-Traffic Engineering Directory, Content Hub &amp; Live Telemetry Platform by Amirhossein Alilu
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Publish Entry
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setIsHudOpen(true)}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Cache &amp; N+1 Telemetry HUD
            </button>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onAuthenticated={handleAuthenticated}
        onLogout={handleLogout}
      />

      {/* Create Post / Listing Modal (with Auto Cache Invalidation) */}
      <CreatePostModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onPublishPost={handlePublishNewPost}
        currentUser={currentUser}
        backendCategories={backendCategories}
      />

      {/* Rich Reader & Detail Modal */}
      <PostDetailModal
        post={selectedPost}
        allPosts={posts}
        isBookmarked={
          selectedPost ? bookmarkedIds.includes(selectedPost.id) : false
        }
        onClose={() => setSelectedPostId(null)}
        onToggleBookmark={handleToggleBookmark}
        onUpvote={handleUpvotePost}
        onSelectRelatedPost={handleSelectPost}
        onSelectTagAndClose={(tag) => {
          setSelectedPostId(null);
          if (!filters.tags.includes(tag)) {
            handleToggleTag(tag);
          }
        }}
      />

      {/* Quick Search Modal (Ctrl+K) */}
      <QuickSearchModal
        isOpen={isQuickSearchOpen}
        posts={posts}
        onClose={() => setIsQuickSearchOpen(false)}
        onSelectPost={handleSelectPost}
        onApplySearchQuery={(q) => setRawSearchInput(q)}
      />
    </div>
  );
}
