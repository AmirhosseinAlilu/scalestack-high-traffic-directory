import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
} from 'axios';
import { CATEGORY_TREE } from '../data/mockPosts';
import {
  CategorySlug,
  ContentType,
  DateRangeFilter,
  FilterState,
  PaginationMode,
  PostItem,
  QueryOptimizationMode,
  SortOption,
  SqlLogEntry,
  TagName,
  TelemetrySnapshot,
} from '../types/platform';

// ============================================================================
// 1. Laravel REST API Request & Response TypeScript Interfaces
// ============================================================================

/**
 * Multi-faceted filter query parameters sent to Laravel `GET /api/v1/posts`
 */
export interface LaravelPostFilterParams {
  q?: string;
  type?: Exclude<ContentType, 'all'>;
  category?: string;
  'tags[]'?: string[];
  date_range?: Exclude<DateRangeFilter, 'all'>;
  sort?: SortOption;
  cursor?: string;
  page?: number;
  per_page?: number;
  eager_load?: 0 | 1;
  cache_bypass?: 0 | 1;
}

/**
 * Individual SQL query entry returned in `meta.sql_log` by Laravel DB::getQueryLog()
 */
export interface LaravelSqlLogItem {
  query: string;
  bindings: (string | number)[];
  time_ms: number;
  is_n_plus_one_duplicate?: boolean;
  caller?: string;
}

/**
 * Performance & Cache Telemetry metadata block (`response.data.meta`)
 * returned directly by the Laravel API Resource / Middleware
 */
export interface LaravelPerformanceMeta {
  cache_status: 'HIT' | 'MISS' | 'BYPASS';
  cache_key: string;
  cache_tags: string[];
  cache_ttl_seconds: number;
  execution_time_ms: number;
  queries_count: number;
  eloquent_mode: QueryOptimizationMode;
  sql_log: LaravelSqlLogItem[];
  pagination?: {
    mode: PaginationMode;
    per_page: number;
    next_cursor: string | null;
    prev_cursor: string | null;
    current_page?: number;
    total?: number;
  };
}

/**
 * Full Laravel API response envelope for `GET /api/v1/posts`
 */
export interface LaravelPostsApiResponse {
  data: PostItem[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: LaravelPerformanceMeta;
}

/**
 * Payload for `POST /api/v1/posts` matching Laravel StorePostRequest
 */
export interface CreatePostPayload {
  category_id: number;
  title: string;
  excerpt: string;
  body: string;
  type: 'article' | 'listing' | 'product';
  status?: 'published' | 'draft';
  location_city?: string;
  budget_usd?: number | null;
  reading_time_min?: number;
  tags?: string[];
}

/**
 * Response from `POST /api/v1/posts` including automatic cache invalidation report
 */
export interface CreatePostApiResponse {
  data: PostItem;
  message: string;
  meta: {
    cache_invalidated: boolean;
    invalidated_tags: string[];
    execution_time_ms: number;
  };
}

/**
 * Response from `POST /api/v1/cache/flush`
 */
export interface FlushCacheApiResponse {
  status: 'flushed';
  flushed_tags: string[];
  ttl_reset_seconds: number;
  execution_time_ms: number;
}

// ============================================================================
// 2. Query Parameter Builder & Serializer for Laravel (`tags[]`, `cursor`, etc.)
// ============================================================================

/**
 * Converts UI `FilterState` + pagination state into strict Laravel REST API params:
 * (`q`, `type`, `category`, `tags[]`, `date_range`, `sort`, `cursor`)
 */
export function buildLaravelFilterParams(
  filters: FilterState,
  options?: {
    cursor?: string | null;
    page?: number;
    perPage?: number;
    paginationMode?: PaginationMode;
    eloquentMode?: QueryOptimizationMode;
    cacheEnabled?: boolean;
  }
): LaravelPostFilterParams {
  const params: LaravelPostFilterParams = {};

  const trimmedQuery = filters.searchQuery.trim();
  if (trimmedQuery.length > 0) {
    params.q = trimmedQuery;
  }

  if (filters.contentType !== 'all') {
    params.type = filters.contentType;
  }

  if (filters.category !== 'all') {
    const catNode = CATEGORY_TREE.find((c) => c.slug === filters.category);
    params.category = catNode ? catNode.apiParam : filters.category;
  }

  if (filters.tags.length > 0) {
    params['tags[]'] = filters.tags.map((tag) =>
      tag === 'Hiring' ? 'remote-job' : tag.toLowerCase()
    );
  }

  if (filters.dateRange !== 'all') {
    params.date_range = filters.dateRange;
  }

  params.sort = filters.sortBy;

  if (options?.paginationMode === 'numbered') {
    params.page = options.page ?? 1;
  } else if (options?.cursor) {
    params.cursor = options.cursor;
  }

  if (options?.perPage) {
    params.per_page = options.perPage;
  }

  if (options?.eloquentMode) {
    params.eager_load = options.eloquentMode === 'eager' ? 1 : 0;
  }

  if (typeof options?.cacheEnabled === 'boolean') {
    params.cache_bypass = options.cacheEnabled ? 0 : 1;
  }

  return params;
}

/**
 * Serializes `LaravelPostFilterParams` into a clean query string supporting
 * PHP/Laravel array syntax (`tags[]=redis&tags[]=api`)
 */
export function serializeLaravelParams(params: Record<string, unknown>): string {
  const parts: string[] = [];

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }

    if (Array.isArray(value)) {
      const arrayKey = key.endsWith('[]') ? key : `${key}[]`;
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') {
          parts.push(
            `${encodeURIComponent(arrayKey)}=${encodeURIComponent(String(item))}`
          );
        }
      }
    } else {
      parts.push(
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
      );
    }
  }

  return parts.join('&');
}

// ============================================================================
// 3. Telemetry Mapper (`meta` -> Frontend `TelemetrySnapshot`)
// ============================================================================

/**
 * Normalizes a Laravel `PostResource` payload (or already-normalized `PostItem`)
 * into the frontend `PostItem` model cleanly and safely.
 */
export interface BackendPostResourcePayload {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  body?: string;
  type?: 'article' | 'listing' | 'product' | string;
  status?: string;
  location_city?: string | null;
  budget_usd?: number | null;
  views_count?: number;
  comments_count?: number;
  reading_time_min?: number;
  is_featured?: boolean;
  published_at?: string | null;
  created_at?: string | null;
  author?: {
    id: number;
    name: string;
    avatar?: string | null;
    bio?: string | null;
    is_admin?: boolean;
  } | null;
  category?: {
    id: number;
    name: string;
    slug: string;
    icon?: string | null;
  } | null;
  tags?: Array<{ id: number; name: string; slug: string }>;
}

const BACKEND_CATEGORY_TO_FRONTEND: Record<string, Exclude<CategorySlug, 'all'>> = {
  'backend-engineering': 'web-laravel',
  'laravel-ecosystem': 'web-laravel',
  'frontend-engineering': 'frontend-ui',
  'react-modern': 'frontend-ui',
  'classifieds-jobs': 'business-freelance',
  'developer-tools': 'security-devops',
  'ai-ml': 'ai-ml',
};

const FRONTEND_CATEGORY_TO_BACKEND: Record<Exclude<CategorySlug, 'all'>, string> = {
  'web-laravel': 'laravel-ecosystem',
  'frontend-ui': 'react-modern',
  'ai-ml': 'backend-engineering',
  'security-devops': 'developer-tools',
  'business-freelance': 'classifieds-jobs',
};

export function mapBackendPostToPostItem(
  raw: BackendPostResourcePayload | PostItem
): PostItem {
  if ('contentType' in raw && Array.isArray(raw.content)) {
    return raw;
  }

  const backend = raw as BackendPostResourcePayload;

  const contentType: Exclude<ContentType, 'all'> =
    backend.type === 'listing'
      ? 'classified'
      : backend.type === 'product'
      ? 'product'
      : 'article';

  const strippedBody = (backend.body ?? backend.excerpt ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+\n/g, '\n')
    .trim();

  const contentParagraphs = strippedBody
    .split(/\n{1,2}/)
    .map((line: string) => line.trim())
    .filter((line: string) => line.length > 0);

  const authorName = backend.author?.name ?? 'ScaleStack Contributor';
  const initials =
    authorName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part: string) => part[0] ?? '')
      .join('')
      .toUpperCase() || 'SS';

  const publishedAtDate = backend.published_at
    ? new Date(backend.published_at)
    : new Date();
  const hoursAgo = Math.max(
    0,
    Math.floor((Date.now() - publishedAtDate.getTime()) / (1000 * 60 * 60))
  );

  let publishedDate = 'Just now';
  try {
    publishedDate = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(publishedAtDate);
  } catch {
    publishedDate = publishedAtDate.toISOString().slice(0, 10);
  }

  const mappedCategory =
    (backend.category?.slug &&
      BACKEND_CATEGORY_TO_FRONTEND[backend.category.slug]) ||
    'web-laravel';

  const mappedTags = (backend.tags ?? []).map((t) => {
    if (
      t.slug === 'remote-job' ||
      t.slug === 'urgent-hiring' ||
      t.slug === 'urgent_hiring'
    ) {
      return 'Hiring' as TagName;
    }
    if (t.slug === 'react') return 'React' as TagName;
    if (t.slug === 'redis') return 'Redis' as TagName;
    if (t.slug === 'laravel') return 'Laravel' as TagName;
    if (t.slug === 'high-traffic' || t.slug === 'n-plus-1') {
      return 'Performance' as TagName;
    }
    return (t.name as TagName) || ('API' as TagName);
  });

  const formattedBudget =
    typeof backend.budget_usd === 'number' && backend.budget_usd > 0
      ? `$${new Intl.NumberFormat('en-US').format(backend.budget_usd)} USD`
      : undefined;

  return {
    id: backend.id,
    title: backend.title,
    slug: backend.slug,
    excerpt: backend.excerpt,
    content: contentParagraphs.length > 0 ? contentParagraphs : [backend.excerpt],
    contentType,
    category: mappedCategory,
    categoryLabel: backend.category?.name ?? 'Software Engineering',
    tags: mappedTags,
    author: {
      id: backend.author?.id ?? 0,
      name: authorName,
      role: backend.author?.is_admin ? 'Principal Systems Architect' : 'Engineering Author',
      company: 'ScaleStack',
      avatarInitials: initials,
      verified: Boolean(backend.author?.is_admin),
    },
    publishedAtHoursAgo: hoursAgo,
    publishedDate,
    readingTimeMinutes: backend.reading_time_min ?? 4,
    views: backend.views_count ?? 0,
    commentsCount: backend.comments_count ?? 0,
    upvotes: Math.max(1, Math.floor((backend.views_count ?? 0) / 120)),
    featured: Boolean(backend.is_featured),
    projectBudget: formattedBudget,
    collaborationType: backend.location_city ?? undefined,
  };
}

/**
 * Reads `meta.cache_status`, `meta.execution_time_ms`, `meta.queries_count`,
 * and `meta.sql_log` directly from a Laravel API response and transforms them
 * into the frontend `TelemetrySnapshot` structure.
 */
export function mapLaravelMetaToTelemetry(
  meta: LaravelPerformanceMeta
): TelemetrySnapshot {
  const sqlLogs: SqlLogEntry[] = (meta.sql_log ?? []).map((entry, index) => {
    const rawSql = (entry as { query?: string; sql?: string }).query ??
      (entry as { sql?: string }).sql ??
      '';
    return {
      id: `laravel-sql-${index + 1}`,
      sql: rawSql,
      bindings: JSON.stringify(entry.bindings ?? []),
      durationMs: Number(entry.time_ms ?? 0),
      isDuplicateNPlusOne: Boolean(entry.is_n_plus_one_duplicate),
      caller: entry.caller ?? 'PostController.php',
    };
  });

  return {
    cacheStatus:
      meta.cache_status === 'HIT'
        ? 'HIT'
        : meta.cache_status === 'MISS'
        ? 'MISS'
        : 'BYPASS',
    cacheKey: meta.cache_key ?? 'redacted',
    responseTimeMs: meta.execution_time_ms,
    dbQueryCount: meta.queries_count,
    eloquentMode:
      meta.eloquent_mode ??
      ((meta as { eager_loading_active?: boolean }).eager_loading_active === false
        ? 'n_plus_one'
        : 'eager'),
    sqlLogs,
    timestamp: new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

/**
 * Builds the exact `LaravelPostsApiResponse` structure from current telemetry
 * so developers can inspect the live JSON contract in the DevTools HUD.
 */
export function buildSimulatedLaravelApiResponse(
  posts: PostItem[],
  telemetry: TelemetrySnapshot,
  nextCursor: string | null,
  prevCursor: string | null
): LaravelPostsApiResponse {
  return {
    data: posts,
    links: {
      first: '/api/v1/posts?cursor=eyJpZCI6MTJ9',
      last: null,
      prev: prevCursor ? `/api/v1/posts?cursor=${prevCursor}` : null,
      next: nextCursor ? `/api/v1/posts?cursor=${nextCursor}` : null,
    },
    meta: {
      cache_status: telemetry.cacheStatus,
      cache_key: telemetry.cacheKey,
      cache_tags: ['posts', 'directory:v1'],
      cache_ttl_seconds: 900,
      execution_time_ms: telemetry.responseTimeMs,
      queries_count: telemetry.dbQueryCount,
      eloquent_mode: telemetry.eloquentMode,
      sql_log: telemetry.sqlLogs.map((log) => ({
        query: log.sql,
        bindings: [log.bindings],
        time_ms: log.durationMs,
        is_n_plus_one_duplicate: log.isDuplicateNPlusOne,
        caller: log.caller,
      })),
      pagination: {
        mode: 'cursor',
        per_page: 6,
        next_cursor: nextCursor,
        prev_cursor: prevCursor,
      },
    },
  };
}

// ============================================================================
// 4. Configured Axios Client & REST API Functions
// ============================================================================

const API_BASE_URL =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_LARAVEL_API_URL) ||
  '/api/v1';

export const laravelApiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  paramsSerializer: {
    serialize: serializeLaravelParams,
  },
});

export interface FetchPostsResult {
  posts: PostItem[];
  links: LaravelPostsApiResponse['links'];
  meta: LaravelPerformanceMeta;
  telemetry: TelemetrySnapshot;
  rawResponse: AxiosResponse<LaravelPostsApiResponse>;
}

/**
 * Fetches filtered posts from Laravel `GET /api/v1/posts` passing all
 * multi-faceted filter parameters (`q`, `type`, `category`, `tags[]`,
 * `date_range`, `sort`, `cursor`) and parses performance metadata
 * (`meta.cache_status`, `meta.execution_time_ms`, `meta.queries_count`, `meta.sql_log`).
 */
export async function fetchPostsFromLaravel(
  filters: FilterState,
  options?: {
    cursor?: string | null;
    page?: number;
    perPage?: number;
    paginationMode?: PaginationMode;
    eloquentMode?: QueryOptimizationMode;
    cacheEnabled?: boolean;
    config?: AxiosRequestConfig;
  }
): Promise<FetchPostsResult> {
  const params = buildLaravelFilterParams(filters, options);

  const response = await laravelApiClient.get<LaravelPostsApiResponse>(
    '/posts',
    {
      ...options?.config,
      params,
    }
  );

  const rawPayload = response.data as unknown as {
    data: Array<BackendPostResourcePayload | PostItem>;
    links?: LaravelPostsApiResponse['links'];
    meta: LaravelPerformanceMeta & {
      telemetry?: LaravelPerformanceMeta & {
        eager_loading_active?: boolean;
        ttl_remaining_seconds?: number;
      };
      pagination?: LaravelPerformanceMeta['pagination'];
    };
  };

  const normalizedMeta: LaravelPerformanceMeta = rawPayload.meta?.telemetry
    ? {
        cache_status: rawPayload.meta.telemetry.cache_status,
        cache_key: rawPayload.meta.telemetry.cache_key ?? 'posts:feed',
        cache_tags: ['posts'],
        cache_ttl_seconds: rawPayload.meta.telemetry.ttl_remaining_seconds ?? 900,
        execution_time_ms: rawPayload.meta.telemetry.execution_time_ms,
        queries_count: rawPayload.meta.telemetry.queries_count,
        eloquent_mode:
          rawPayload.meta.telemetry.eager_loading_active === false ? 'n_plus_one' : 'eager',
        sql_log: rawPayload.meta.telemetry.sql_log ?? [],
        pagination: rawPayload.meta.pagination,
      }
    : rawPayload.meta;

  const normalizedPosts = (rawPayload.data ?? []).map(mapBackendPostToPostItem);
  const telemetry = mapLaravelMetaToTelemetry(normalizedMeta);

  return {
    posts: normalizedPosts,
    links: rawPayload.links ?? { first: null, last: null, prev: null, next: null },
    meta: normalizedMeta,
    telemetry,
    rawResponse: response,
  };
}

/**
 * Fetches live posts from the real Laravel API backend using backend query conventions.
 */
export async function fetchLivePostsFromLaravel(
  filters: FilterState,
  options?: {
    cursor?: string | null;
    perPage?: number;
    eloquentMode?: QueryOptimizationMode;
    cacheEnabled?: boolean;
    backendCategorySlug?: string;
    config?: AxiosRequestConfig;
  }
): Promise<FetchPostsResult> {
  const params: Record<string, unknown> = {};

  if (filters.searchQuery.trim()) {
    params.q = filters.searchQuery.trim();
  }
  if (filters.contentType !== 'all') {
    params.type = filters.contentType === 'classified' ? 'listing' : filters.contentType;
  }
  if (options?.backendCategorySlug) {
    params.category = options.backendCategorySlug;
  } else if (filters.category !== 'all') {
    params.category =
      FRONTEND_CATEGORY_TO_BACKEND[filters.category] ?? filters.category;
  }
  if (filters.tags.length > 0) {
    const tagMap: Record<string, string> = {
      Laravel: 'laravel',
      React: 'react',
      Redis: 'redis',
      Performance: 'high-traffic',
      API: 'clean-architecture',
      Hiring: 'remote-job',
    };
    params.tags = filters.tags.map((t) => tagMap[t] ?? t.toLowerCase()).join(',');
  }
  if (filters.dateRange !== 'all') {
    params.date_range =
      filters.dateRange === 'week'
        ? '7d'
        : filters.dateRange === 'month'
        ? '30d'
        : filters.dateRange;
  }

  params.sort =
    filters.sortBy === 'engaged'
      ? 'discussed'
      : filters.sortBy === 'newest'
      ? 'latest'
      : 'popular';

  if (options?.cursor) {
    params.cursor = options.cursor;
  }
  if (options?.perPage) {
    params.per_page = options.perPage;
  }

  params.use_cache = options?.cacheEnabled === false ? 0 : 1;
  params.simulate_n_plus_1 = options?.eloquentMode === 'n_plus_one' ? 1 : 0;

  const response = await laravelApiClient.get<LaravelPostsApiResponse>('/posts', {
    ...options?.config,
    params,
  });

  const rawPayload = response.data as unknown as {
    data: BackendPostResourcePayload[];
    links?: LaravelPostsApiResponse['links'];
    meta: {
      pagination?: LaravelPerformanceMeta['pagination'];
      telemetry?: LaravelPerformanceMeta & {
        eager_loading_active?: boolean;
        ttl_remaining_seconds?: number;
      };
    };
  };

  const tMeta = rawPayload.meta?.telemetry;
  const normalizedMeta: LaravelPerformanceMeta = {
    cache_status: tMeta?.cache_status ?? 'MISS',
    cache_key: tMeta?.cache_key ?? 'posts:feed',
    cache_tags: ['posts'],
    cache_ttl_seconds: tMeta?.ttl_remaining_seconds ?? 900,
    execution_time_ms: tMeta?.execution_time_ms ?? 1,
    queries_count: tMeta?.queries_count ?? 0,
    eloquent_mode: tMeta?.eager_loading_active === false ? 'n_plus_one' : 'eager',
    sql_log: tMeta?.sql_log ?? [],
    pagination: rawPayload.meta?.pagination,
  };

  return {
    posts: (rawPayload.data ?? []).map(mapBackendPostToPostItem),
    links: rawPayload.links ?? { first: null, last: null, prev: null, next: null },
    meta: normalizedMeta,
    telemetry: mapLaravelMetaToTelemetry(normalizedMeta),
    rawResponse: response,
  };
}

export interface SidebarWidgetResponse {
  categories: Array<{
    id: number;
    name: string;
    slug: string;
    posts_count?: number;
    children?: Array<{ id: number; name: string; slug: string; posts_count?: number }>;
  }>;
  trendingPosts: Array<{ id: number; title: string; slug: string; views_count: number }>;
}

/**
 * Fetches cached sidebar taxonomy and trending widgets from `GET /api/v1/widgets/sidebar`.
 */
export async function fetchSidebarWidgetsFromLaravel(
  config?: AxiosRequestConfig
): Promise<SidebarWidgetResponse> {
  const response = await laravelApiClient.get<{
    data: {
      categories_tree?: SidebarWidgetResponse['categories'];
      trending_posts?: SidebarWidgetResponse['trendingPosts'];
    };
  }>('/widgets/sidebar', config);

  return {
    categories: response.data?.data?.categories_tree ?? [],
    trendingPosts: response.data?.data?.trending_posts ?? [],
  };
}

/**
 * Fetches full post details via `GET /api/v1/posts/{slug}` (increments DB views_count).
 */
export async function fetchPostDetailFromLaravel(
  slug: string,
  config?: AxiosRequestConfig
): Promise<PostItem> {
  const response = await laravelApiClient.get<{ data: BackendPostResourcePayload }>(
    `/posts/${encodeURIComponent(slug)}`,
    config
  );
  return mapBackendPostToPostItem(response.data.data);
}

/**
 * Publishes a new post/listing via `POST /api/v1/posts`.
 * On the Laravel backend, `PostObserver@created` automatically runs
 * `Cache::tags(['posts'])->flush()` and returns the invalidation confirmation in `meta`.
 */
export async function createPostInLaravel(
  payload: CreatePostPayload,
  config?: AxiosRequestConfig
): Promise<CreatePostApiResponse> {
  const response = await laravelApiClient.post<CreatePostApiResponse>(
    '/posts',
    payload,
    config
  );
  return response.data;
}

/**
 * Manually flushes tracked cache keys via `POST /api/v1/dev/cache/flush` (Admin only)
 */
export async function flushLaravelRedisCache(
  tags: string[] = ['posts', 'home:trending:v1', 'taxonomy:tree:v1'],
  config?: AxiosRequestConfig
): Promise<FlushCacheApiResponse> {
  const response = await laravelApiClient.post<FlushCacheApiResponse>(
    '/dev/cache/flush',
    { tags },
    config
  );
  return response.data;
}

export interface LaravelAuthUser {
  id: number;
  name: string;
  avatar?: string | null;
  bio?: string | null;
  is_admin: boolean;
}

export interface LaravelAuthResponse {
  status: 'success' | 'error';
  message: string;
  data: {
    user: LaravelAuthUser;
    access_token: string;
    token_type: string;
    expires_at?: string;
    is_admin?: boolean;
  };
}

/**
 * Sets or clears the Bearer Authorization header on the Axios API client.
 */
export function setLaravelAuthToken(token: string | null): void {
  if (token) {
    laravelApiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete laravelApiClient.defaults.headers.common.Authorization;
  }
}

/**
 * Authenticates credentials against Laravel `POST /api/v1/auth/login`.
 */
export async function loginWithLaravel(
  email: string,
  password: string,
  config?: AxiosRequestConfig
): Promise<LaravelAuthResponse> {
  const response = await laravelApiClient.post<LaravelAuthResponse>(
    '/auth/login',
    { email, password },
    config
  );
  return response.data;
}

/**
 * Registers a new account against Laravel `POST /api/v1/auth/register`.
 */
export async function registerWithLaravel(
  payload: { name: string; email: string; password: string; bio?: string },
  config?: AxiosRequestConfig
): Promise<LaravelAuthResponse> {
  const response = await laravelApiClient.post<LaravelAuthResponse>(
    '/auth/register',
    payload,
    config
  );
  return response.data;
}

/**
 * Revokes current Sanctum Bearer token via `POST /api/v1/auth/logout`.
 */
export async function logoutFromLaravel(
  config?: AxiosRequestConfig
): Promise<void> {
  try {
    await laravelApiClient.post('/auth/logout', {}, config);
  } finally {
    setLaravelAuthToken(null);
  }
}

/**
 * Requests a password reset email via `POST /api/v1/auth/forgot-password`.
 */
export async function requestPasswordReset(
  email: string,
  config?: AxiosRequestConfig
): Promise<{ status: string; message: string }> {
  const response = await laravelApiClient.post<{ status: string; message: string }>(
    '/auth/forgot-password',
    { email },
    config
  );
  return response.data;
}

/**
 * Completes password reset using emailed token via `POST /api/v1/auth/reset-password`.
 */
export async function resetPasswordWithToken(
  payload: {
    email: string;
    token: string;
    password: string;
    password_confirmation: string;
  },
  config?: AxiosRequestConfig
): Promise<{ status: string; message: string }> {
  const response = await laravelApiClient.post<{ status: string; message: string }>(
    '/auth/reset-password',
    payload,
    config
  );
  return response.data;
}
