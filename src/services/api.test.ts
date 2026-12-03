import test from 'node:test';
import assert from 'node:assert/strict';
import { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { INITIAL_POSTS } from '../data/mockPosts';
import { FilterState } from '../types/platform';
import {
  buildLaravelFilterParams,
  fetchLivePostsFromLaravel,
  fetchPostsFromLaravel,
  flushLaravelRedisCache,
  LaravelPostsApiResponse,
  loginWithLaravel,
  mapBackendPostToPostItem,
  mapLaravelMetaToTelemetry,
  requestPasswordReset,
  serializeLaravelParams,
  setLaravelAuthToken,
} from './api';

const SAMPLE_FILTERS: FilterState = {
  searchQuery: 'laravel cache',
  contentType: 'article',
  category: 'web-laravel',
  tags: ['Laravel', 'Redis', 'Hiring'],
  dateRange: 'week',
  sortBy: 'popular',
};

test('buildLaravelFilterParams maps all multi-faceted filter fields accurately', () => {
  const params = buildLaravelFilterParams(SAMPLE_FILTERS, {
    cursor: 'eyJpZCI6MTJ9',
    paginationMode: 'cursor',
    eloquentMode: 'eager',
    cacheEnabled: true,
  });

  assert.equal(params.q, 'laravel cache');
  assert.equal(params.type, 'article');
  assert.equal(params.category, 'laravel');
  assert.deepEqual(params['tags[]'], ['laravel', 'redis', 'remote-job']);
  assert.equal(params.date_range, 'week');
  assert.equal(params.sort, 'popular');
  assert.equal(params.cursor, 'eyJpZCI6MTJ9');
  assert.equal(params.eager_load, 1);
  assert.equal(params.cache_bypass, 0);
});

test('serializeLaravelParams serializes tags[] in Laravel array format alongside cursor and sort', () => {
  const params = buildLaravelFilterParams(SAMPLE_FILTERS, {
    cursor: 'eyJpZCI6MTJ9',
    paginationMode: 'cursor',
  });
  const queryString = serializeLaravelParams(
    params as unknown as Record<string, unknown>
  );

  assert.ok(queryString.includes('type=article'));
  assert.ok(queryString.includes('category=laravel'));
  assert.ok(queryString.includes('tags%5B%5D=laravel'));
  assert.ok(queryString.includes('tags%5B%5D=redis'));
  assert.ok(queryString.includes('tags%5B%5D=remote-job'));
  assert.ok(queryString.includes('date_range=week'));
  assert.ok(queryString.includes('sort=popular'));
  assert.ok(queryString.includes('cursor=eyJpZCI6MTJ9'));
});

test('fetchPostsFromLaravel passes filter params via Axios and parses meta.cache_status, meta.execution_time_ms, meta.queries_count, and meta.sql_log', async () => {
  let capturedUrl = '';
  let capturedQuery = '';

  const mockAdapter = async (
    config: InternalAxiosRequestConfig
  ): Promise<AxiosResponse<LaravelPostsApiResponse>> => {
    capturedUrl = config.url ?? '';
    const serializer = config.paramsSerializer as any;
    if (typeof serializer === 'function') {
      capturedQuery = serializer(config.params);
    } else if (serializer && typeof serializer.serialize === 'function') {
      capturedQuery = serializer.serialize(config.params);
    } else {
      capturedQuery = '';
    }

    const mockPayload: LaravelPostsApiResponse = {
      data: INITIAL_POSTS.slice(0, 2),
      links: {
        first: '/api/v1/posts?cursor=eyJpZCI6MTJ9',
        last: null,
        prev: null,
        next: '/api/v1/posts?cursor=eyJpZCI6MTAyfQ',
      },
      meta: {
        cache_status: 'MISS',
        cache_key: 'posts:feed:v1:laravel:redis',
        cache_tags: ['posts', 'category:laravel'],
        cache_ttl_seconds: 892,
        execution_time_ms: 345,
        queries_count: 2,
        eloquent_mode: 'eager',
        sql_log: [
          {
            query: 'SELECT * FROM "posts" WHERE "category" = ? ORDER BY "views" DESC LIMIT 6',
            bindings: ['laravel'],
            time_ms: 4.1,
            is_n_plus_one_duplicate: false,
            caller: 'PostRepository.php:48',
          },
          {
            query: 'SELECT * FROM "tags" INNER JOIN "post_tag" ON "tags"."id" = "post_tag"."tag_id" WHERE "post_tag"."post_id" IN (101, 102)',
            bindings: [101, 102],
            time_ms: 2.3,
            is_n_plus_one_duplicate: false,
            caller: 'PostRepository.php:49',
          },
        ],
      },
    };

    return {
      data: mockPayload,
      status: 200,
      statusText: 'OK',
      headers: {
        'server-timing': 'cache;desc="MISS", db;dur=6.4',
      },
      config,
    };
  };

  const result = await fetchPostsFromLaravel(SAMPLE_FILTERS, {
    cursor: 'eyJpZCI6MTJ9',
    paginationMode: 'cursor',
    config: { adapter: mockAdapter },
  });

  assert.equal(capturedUrl, '/posts');
  assert.ok(capturedQuery.includes('category=laravel'));
  assert.ok(capturedQuery.includes('tags%5B%5D=laravel'));
  assert.ok(capturedQuery.includes('cursor=eyJpZCI6MTJ9'));

  // Verify performance metadata extracted from response.data.meta
  assert.equal(result.meta.cache_status, 'MISS');
  assert.equal(result.meta.execution_time_ms, 345);
  assert.equal(result.meta.queries_count, 2);
  assert.equal(result.meta.sql_log.length, 2);

  // Verify mapped frontend TelemetrySnapshot
  assert.equal(result.telemetry.cacheStatus, 'MISS');
  assert.equal(result.telemetry.responseTimeMs, 345);
  assert.equal(result.telemetry.dbQueryCount, 2);
  assert.equal(result.telemetry.sqlLogs.length, 2);
  assert.equal(result.posts.length, 2);
});

test('mapLaravelMetaToTelemetry handles N+1 query logs accurately', () => {
  const telemetry = mapLaravelMetaToTelemetry({
    cache_status: 'BYPASS',
    cache_key: 'posts:feed:v1:n1',
    cache_tags: ['posts'],
    cache_ttl_seconds: 900,
    execution_time_ms: 540,
    queries_count: 26,
    eloquent_mode: 'n_plus_one',
    sql_log: [
      {
        query: 'SELECT * FROM tags WHERE post_id = ?',
        bindings: [101],
        time_ms: 8.4,
        is_n_plus_one_duplicate: true,
        caller: 'PostResource.php:24',
      },
    ],
  });

  assert.equal(telemetry.cacheStatus, 'BYPASS');
  assert.equal(telemetry.dbQueryCount, 26);
  assert.equal(telemetry.eloquentMode, 'n_plus_one');
  assert.equal(telemetry.sqlLogs[0].isDuplicateNPlusOne, true);
});

test('auth and cache flush helpers call expected Laravel v1 endpoints with Bearer token', async () => {
  const requests: { url?: string; method?: string; auth?: string }[] = [];

  const mockAdapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    requests.push({
      url: config.url,
      method: config.method,
      auth: String(config.headers?.Authorization ?? ''),
    });

    if (config.url === '/auth/login') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          message: 'ok',
          data: {
            user: { id: 1, name: 'Test', is_admin: true },
            access_token: 'test-token-123',
            token_type: 'Bearer',
          },
        },
      };
    }

    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: { status: 'flushed', flushed_tags: ['posts'], ttl_reset_seconds: 900, execution_time_ms: 1 },
    };
  };

  const loginRes = await loginWithLaravel('test@scalestack.dev', 'StrongPass123', { adapter: mockAdapter });
  setLaravelAuthToken(loginRes.data.access_token);
  await flushLaravelRedisCache(undefined, { adapter: mockAdapter });
  setLaravelAuthToken(null);

  assert.equal(requests[0].url, '/auth/login');
  assert.equal(requests[0].method, 'post');
  assert.equal(requests[1].url, '/dev/cache/flush');
  assert.equal(requests[1].auth, 'Bearer test-token-123');
});

test('mapBackendPostToPostItem and fetchLivePostsFromLaravel normalize real Laravel API response', async () => {
  const sampleBackendItem = {
    id: 501,
    title: 'Live Listing from Laravel API',
    slug: 'live-laravel-ad',
    excerpt: 'Live API integration summary',
    body: '<p>First test paragraph</p>\n\nSecond test paragraph',
    type: 'listing',
    budget_usd: 145000,
    views_count: 240,
    comments_count: 5,
    reading_time_min: 3,
    is_featured: true,
    published_at: new Date().toISOString(),
    author: { id: 1, name: 'Amirhossein Alilu', is_admin: true },
    category: { id: 5, name: 'Engineering Roles & Contracts', slug: 'classifieds-jobs' },
    tags: [{ id: 1, name: 'Laravel', slug: 'laravel' }],
  };

  const mapped = mapBackendPostToPostItem(sampleBackendItem);
  assert.equal(mapped.contentType, 'classified');
  assert.equal(mapped.category, 'business-freelance');
  assert.equal(mapped.featured, true);
  assert.ok(mapped.content[0].includes('First test paragraph'));

  let resetUrl = '';
  const mockAdapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    if (config.url === '/auth/forgot-password') {
      resetUrl = config.url;
      return { status: 200, statusText: 'OK', headers: {}, config, data: { status: 'success', message: 'sent' } };
    }
    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: {
        status: 'success',
        data: [sampleBackendItem],
        meta: {
          pagination: { per_page: 6, next_cursor: 'cur123', prev_cursor: null, has_more: true },
          telemetry: {
            cache_status: 'HIT',
            cache_key: 'posts:feed:abc',
            ttl_remaining_seconds: 850,
            execution_time_ms: 2.5,
            queries_count: 0,
            eager_loading_active: true,
            sql_log: [],
          },
        },
      },
    };
  };

  const liveRes = await fetchLivePostsFromLaravel(SAMPLE_FILTERS, { config: { adapter: mockAdapter } });
  assert.equal(liveRes.posts.length, 1);
  assert.equal(liveRes.posts[0].contentType, 'classified');
  assert.equal(liveRes.telemetry.cacheStatus, 'HIT');
  assert.equal(liveRes.meta.pagination?.next_cursor, 'cur123');

  await requestPasswordReset('admin@scalestack.dev', { adapter: mockAdapter });
  assert.equal(resetUrl, '/auth/forgot-password');
});
