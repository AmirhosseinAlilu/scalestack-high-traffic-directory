import { CATEGORY_TREE } from '../data/mockPosts';
import {
  FilterState,
  PaginationMode,
  PostItem,
  QueryOptimizationMode,
  SqlLogEntry,
  TelemetrySnapshot,
} from '../types/platform';

export function formatNumber(num: number): string {
  return num.toLocaleString('en-US');
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function encodeCursor(postId: number): string {
  // Deterministic base64 representation of {"id": postId}
  const json = `{"id":${postId}}`;
  if (typeof btoa === 'function') {
    return btoa(json).replace(/=+$/, '');
  }
  return Buffer.from(json, 'utf-8').toString('base64').replace(/=+$/, '');
}

export function filterAndSortPosts(
  posts: PostItem[],
  filters: FilterState,
  bookmarkedIds: number[] = []
): PostItem[] {
  const query = filters.searchQuery.trim().toLowerCase();

  const filtered = posts.filter((post) => {
    if (filters.onlyBookmarked && !bookmarkedIds.includes(post.id)) {
      return false;
    }

    if (filters.contentType !== 'all' && post.contentType !== filters.contentType) {
      return false;
    }

    if (filters.category !== 'all' && post.category !== filters.category) {
      return false;
    }

    if (filters.tags.length > 0) {
      const hasAllSelectedTags = filters.tags.every((tag) => post.tags.includes(tag));
      if (!hasAllSelectedTags) {
        return false;
      }
    }

    if (filters.dateRange !== 'all') {
      const maxHours =
        filters.dateRange === '24h'
          ? 24
          : filters.dateRange === 'week'
          ? 24 * 7
          : 24 * 30;
      if (post.publishedAtHoursAgo > maxHours) {
        return false;
      }
    }

    if (query.length > 0) {
      const haystack = [
        post.title,
        post.excerpt,
        post.author.name,
        post.author.company,
        post.categoryLabel,
        ...post.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    // Always keep newly created user posts (publishedAtHoursAgo === 0) at the very top of the feed
    if (a.publishedAtHoursAgo === 0 && b.publishedAtHoursAgo !== 0) return -1;
    if (b.publishedAtHoursAgo === 0 && a.publishedAtHoursAgo !== 0) return 1;
    if (a.publishedAtHoursAgo === 0 && b.publishedAtHoursAgo === 0) {
      return b.id - a.id;
    }

    if (filters.sortBy === 'popular') {
      return b.views - a.views;
    }
    if (filters.sortBy === 'newest') {
      return a.publishedAtHoursAgo - b.publishedAtHoursAgo;
    }
    if (filters.sortBy === 'engaged') {
      return b.upvotes + b.commentsCount * 3 - (a.upvotes + a.commentsCount * 3);
    }
    return 0;
  });
}

export interface PaginatedResult {
  items: PostItem[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  nextCursor: string | null;
  prevCursor: string | null;
  hasNext: boolean;
  hasPrev: boolean;
}

export function paginatePosts(
  posts: PostItem[],
  mode: PaginationMode,
  page: number,
  perPage: number
): PaginatedResult {
  const totalItems = posts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * perPage;
  const items = posts.slice(startIndex, startIndex + perPage);

  const lastVisiblePost = items[items.length - 1];
  const prevBoundaryPost = startIndex > 0 ? posts[startIndex - 1] : null;

  const hasNext = safePage < totalPages;
  const hasPrev = safePage > 1;

  return {
    items,
    totalItems,
    totalPages,
    currentPage: safePage,
    nextCursor: hasNext && lastVisiblePost ? encodeCursor(lastVisiblePost.id) : null,
    prevCursor: hasPrev && prevBoundaryPost ? encodeCursor(prevBoundaryPost.id) : null,
    hasNext,
    hasPrev,
  };
}

export function buildApiQueryString(
  filters: FilterState,
  paginationMode: PaginationMode,
  page: number,
  activeCursor: string | null
): string {
  const params: string[] = [];

  if (filters.contentType !== 'all') {
    params.push(`type=${filters.contentType}`);
  }

  if (filters.category !== 'all') {
    const catNode = CATEGORY_TREE.find((c) => c.slug === filters.category);
    params.push(`category=${catNode ? catNode.apiParam : filters.category}`);
  }

  if (filters.tags.length > 0) {
    const normalizedTags = filters.tags
      .map((t) => (t === 'Hiring' ? 'remote-job' : t.toLowerCase()))
      .join(',');
    params.push(`tags=${normalizedTags}`);
  }

  if (filters.dateRange !== 'all') {
    params.push(`range=${filters.dateRange}`);
  }

  if (filters.searchQuery.trim().length > 0) {
    params.push(`q=${encodeURIComponent(filters.searchQuery.trim())}`);
  }

  params.push(`sort=${filters.sortBy}`);

  if (paginationMode === 'cursor') {
    const cursorToken = activeCursor ?? encodeCursor(12);
    params.push(`cursor=${cursorToken}`);
  } else {
    params.push(`page=${page}`);
  }

  return `GET /api/v1/posts?${params.join('&')}`;
}

export function buildRedisCacheKey(
  filters: FilterState,
  paginationMode: PaginationMode,
  page: number,
  activeCursor: string | null
): string {
  const catPart = filters.category;
  const typePart = filters.contentType;
  const tagsPart = filters.tags.length > 0 ? [...filters.tags].sort().join(',') : 'none';
  const rangePart = filters.dateRange;
  const sortPart = filters.sortBy;
  const qPart = filters.searchQuery.trim().toLowerCase() || 'all';
  const pagePart =
    paginationMode === 'cursor' ? `cur_${activeCursor ?? 'first'}` : `p_${page}`;

  return `posts:feed:v1:t=${typePart}:cat=${catPart}:tags=${tagsPart}:r=${rangePart}:s=${sortPart}:q=${qPart}:${pagePart}`;
}

export function buildTelemetrySnapshot(options: {
  cacheEnabled: boolean;
  isCacheHit: boolean;
  cacheKey: string;
  eloquentMode: QueryOptimizationMode;
  visiblePosts: PostItem[];
  paginationMode: PaginationMode;
  page: number;
}): TelemetrySnapshot {
  const {
    cacheEnabled,
    isCacheHit,
    cacheKey,
    eloquentMode,
    visiblePosts,
    paginationMode,
    page,
  } = options;

  const nowStr = new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (cacheEnabled && isCacheHit) {
    return {
      cacheStatus: 'HIT',
      cacheKey,
      responseTimeMs: 9,
      dbQueryCount: 0,
      eloquentMode,
      sqlLogs: [],
      timestamp: nowStr,
    };
  }

  const postIds = visiblePosts.length > 0 ? visiblePosts.map((p) => p.id) : [101, 102, 103, 104, 105, 106];
  const authorIds = Array.from(new Set(visiblePosts.map((p) => p.author.id)));
  const paginationClause =
    paginationMode === 'cursor'
      ? `WHERE "posts"."id" < 120 ORDER BY "posts"."id" DESC LIMIT 6`
      : `ORDER BY "posts"."views" DESC LIMIT 6 OFFSET ${(page - 1) * 6}`;

  if (eloquentMode === 'eager') {
    const sqlLogs: SqlLogEntry[] = [
      {
        id: 'q-eager-1',
        sql: `SELECT "id", "title", "slug", "excerpt", "author_id", "category", "views", "published_at" FROM "posts" ${paginationClause};`,
        bindings: `[limit: 6]`,
        durationMs: 4.2,
        isDuplicateNPlusOne: false,
        caller: 'PostRepository.php:48 (with Eager Loading)',
      },
      {
        id: 'q-eager-2',
        sql: `SELECT "tags".*, "post_tag"."post_id" FROM "tags" INNER JOIN "post_tag" ON "tags"."id" = "post_tag"."tag_id" WHERE "post_tag"."post_id" IN (${postIds.join(', ')}) AND "authors"."id" IN (${(authorIds.length ? authorIds : [1, 2, 3]).join(', ')});`,
        bindings: `[${postIds.join(', ')}]`,
        durationMs: 2.6,
        isDuplicateNPlusOne: false,
        caller: 'PostRepository.php:49 (with(["author", "category", "tags"]))',
      },
    ];

    return {
      cacheStatus: cacheEnabled ? 'MISS' : 'BYPASS',
      cacheKey,
      responseTimeMs: 345,
      dbQueryCount: 2,
      eloquentMode: 'eager',
      sqlLogs,
      timestamp: nowStr,
    };
  }

  // N+1 Problem Detected: 1 main query + 25 repeated lazy-loaded queries = 26 queries
  const nPlusOneLogs: SqlLogEntry[] = [
    {
      id: 'q-n1-main',
      sql: `SELECT * FROM "posts" ${paginationClause};`,
      bindings: `[]`,
      durationMs: 5.1,
      isDuplicateNPlusOne: false,
      caller: 'PostController.php:31 (Missing ->with())',
    },
  ];

  for (let i = 0; i < 20; i++) {
    const targetPostId = postIds[i % postIds.length] + i;
    nPlusOneLogs.push({
      id: `q-n1-tag-${i + 1}`,
      sql: `SELECT * FROM "tags" INNER JOIN "post_tag" ON "tags"."id" = "post_tag"."tag_id" WHERE "post_tag"."post_id" = ?;`,
      bindings: `[${targetPostId}]`,
      durationMs: 8.4,
      isDuplicateNPlusOne: true,
      caller: `PostResource.php:24 ($this->tags inside loop #${i + 1})`,
    });
  }

  for (let i = 0; i < 5; i++) {
    const targetAuthorId = (authorIds[i % Math.max(1, authorIds.length)] ?? 1) + i;
    nPlusOneLogs.push({
      id: `q-n1-author-${i + 1}`,
      sql: `SELECT * FROM "users" WHERE "users"."id" = ? LIMIT 1;`,
      bindings: `[${targetAuthorId}]`,
      durationMs: 6.2,
      isDuplicateNPlusOne: true,
      caller: `PostResource.php:19 ($this->author inside loop #${i + 1})`,
    });
  }

  return {
    cacheStatus: cacheEnabled ? 'MISS' : 'BYPASS',
    cacheKey,
    responseTimeMs: 540,
    dbQueryCount: 26,
    eloquentMode: 'n_plus_one',
    sqlLogs: nPlusOneLogs,
    timestamp: nowStr,
  };
}
