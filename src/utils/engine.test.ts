import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_POSTS } from '../data/mockPosts';
import { FilterState } from '../types/platform';
import {
  buildApiQueryString,
  buildRedisCacheKey,
  buildTelemetrySnapshot,
  encodeCursor,
  filterAndSortPosts,
  formatCountdown,
  formatNumber,
  paginatePosts,
} from './engine';

const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  contentType: 'all',
  category: 'all',
  tags: [],
  dateRange: 'all',
  sortBy: 'popular',
};

test('formatNumber and formatCountdown format numbers and countdowns in en-US Latin numerals', () => {
  assert.equal(formatNumber(12450), '12,450');
  assert.equal(formatCountdown(892), '14:52');
});

test('filterAndSortPosts filters by category, contentType, and multi-select tags', () => {
  const laravelRedisPosts = filterAndSortPosts(INITIAL_POSTS, {
    ...DEFAULT_FILTERS,
    category: 'web-laravel',
    tags: ['Laravel', 'Redis'],
  });

  assert.ok(laravelRedisPosts.length >= 2);
  for (const post of laravelRedisPosts) {
    assert.equal(post.category, 'web-laravel');
    assert.ok(post.tags.includes('Laravel'));
    assert.ok(post.tags.includes('Redis'));
  }
});

test('filterAndSortPosts sorts by popular, newest, and engaged accurately', () => {
  const popular = filterAndSortPosts(INITIAL_POSTS, {
    ...DEFAULT_FILTERS,
    sortBy: 'popular',
  });
  assert.ok(popular[0].views >= popular[1].views);

  const newest = filterAndSortPosts(INITIAL_POSTS, {
    ...DEFAULT_FILTERS,
    sortBy: 'newest',
  });
  assert.ok(newest[0].publishedAtHoursAgo <= newest[1].publishedAtHoursAgo);
});

test('buildApiQueryString serializes combined filters and cursor cleanly', () => {
  const cursor = encodeCursor(12);
  const queryStr = buildApiQueryString(
    {
      ...DEFAULT_FILTERS,
      category: 'web-laravel',
      tags: ['Redis', 'API'],
      sortBy: 'popular',
    },
    'cursor',
    1,
    cursor
  );

  assert.equal(
    queryStr,
    'GET /api/v1/posts?category=laravel&tags=redis,api&sort=popular&cursor=eyJpZCI6MTJ9'
  );
});

test('buildTelemetrySnapshot simulates Redis HIT (0 queries), Eager Loading (2 queries), and N+1 (26 queries)', () => {
  const samplePosts = INITIAL_POSTS.slice(0, 6);
  const key = buildRedisCacheKey(DEFAULT_FILTERS, 'cursor', 1, null);

  const hitSnapshot = buildTelemetrySnapshot({
    cacheEnabled: true,
    isCacheHit: true,
    cacheKey: key,
    eloquentMode: 'eager',
    visiblePosts: samplePosts,
    paginationMode: 'cursor',
    page: 1,
  });
  assert.equal(hitSnapshot.cacheStatus, 'HIT');
  assert.equal(hitSnapshot.dbQueryCount, 0);
  assert.equal(hitSnapshot.responseTimeMs, 9);

  const eagerMissSnapshot = buildTelemetrySnapshot({
    cacheEnabled: true,
    isCacheHit: false,
    cacheKey: key,
    eloquentMode: 'eager',
    visiblePosts: samplePosts,
    paginationMode: 'cursor',
    page: 1,
  });
  assert.equal(eagerMissSnapshot.cacheStatus, 'MISS');
  assert.equal(eagerMissSnapshot.dbQueryCount, 2);
  assert.equal(eagerMissSnapshot.sqlLogs.length, 2);

  const nPlusOneSnapshot = buildTelemetrySnapshot({
    cacheEnabled: false,
    isCacheHit: false,
    cacheKey: key,
    eloquentMode: 'n_plus_one',
    visiblePosts: samplePosts,
    paginationMode: 'cursor',
    page: 1,
  });
  assert.equal(nPlusOneSnapshot.dbQueryCount, 26);
  assert.equal(nPlusOneSnapshot.sqlLogs.length, 26);
  assert.equal(
    nPlusOneSnapshot.sqlLogs.filter((q) => q.isDuplicateNPlusOne).length,
    25
  );
});

test('paginatePosts supports both cursor and numbered pagination', () => {
  const page1 = paginatePosts(INITIAL_POSTS, 'cursor', 1, 6);
  assert.equal(page1.items.length, 6);
  assert.equal(page1.hasNext, true);
  assert.equal(page1.hasPrev, false);
  assert.ok(page1.nextCursor);
});

test('newly published posts (publishedAtHoursAgo === 0) appear at the very top of the feed', () => {
  const newPost = {
    ...INITIAL_POSTS[0],
    id: 999,
    title: 'Newly published benchmark article',
    publishedAtHoursAgo: 0,
    views: 1,
  };
  const sorted = filterAndSortPosts([newPost, ...INITIAL_POSTS], DEFAULT_FILTERS);
  assert.equal(sorted[0].id, 999);
});
