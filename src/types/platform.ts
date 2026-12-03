export type ContentType = 'all' | 'article' | 'classified' | 'product';

export type CategorySlug =
  | 'all'
  | 'web-laravel'
  | 'ai-ml'
  | 'frontend-ui'
  | 'security-devops'
  | 'business-freelance';

export type TagName =
  | 'Laravel'
  | 'React'
  | 'Redis'
  | 'Performance'
  | 'API'
  | 'Hiring';

export type DateRangeFilter = 'all' | '24h' | 'week' | 'month';

export type SortOption = 'popular' | 'newest' | 'engaged';

export type PaginationMode = 'cursor' | 'numbered';

export type QueryOptimizationMode = 'eager' | 'n_plus_one';

export interface Author {
  id: number;
  name: string;
  role: string;
  company: string;
  avatarInitials: string;
  verified: boolean;
}

export interface PostItem {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string[];
  codeSnippet?: {
    language: string;
    title: string;
    code: string;
  };
  contentType: Exclude<ContentType, 'all'>;
  category: Exclude<CategorySlug, 'all'>;
  categoryLabel: string;
  tags: TagName[];
  author: Author;
  publishedAtHoursAgo: number;
  publishedDate: string;
  readingTimeMinutes: number;
  views: number;
  commentsCount: number;
  upvotes: number;
  featured?: boolean;
  // Optional marketplace / classified fields
  projectBudget?: string;
  collaborationType?: string;
  productUrl?: string;
  productVersion?: string;
}

export interface FilterState {
  searchQuery: string;
  contentType: ContentType;
  category: CategorySlug;
  tags: TagName[];
  dateRange: DateRangeFilter;
  sortBy: SortOption;
  onlyBookmarked?: boolean;
}

export interface SqlLogEntry {
  id: string;
  sql: string;
  bindings: string;
  durationMs: number;
  isDuplicateNPlusOne: boolean;
  caller: string;
}

export interface TelemetrySnapshot {
  cacheStatus: 'HIT' | 'MISS' | 'BYPASS';
  cacheKey: string;
  responseTimeMs: number;
  dbQueryCount: number;
  eloquentMode: QueryOptimizationMode;
  sqlLogs: SqlLogEntry[];
  timestamp: string;
  invalidatedTag?: string;
}

export interface CategoryNode {
  id?: number;
  slug: Exclude<CategorySlug, 'all'>;
  name: string;
  apiParam: string;
  description: string;
  subcategories: string[];
  postsCount?: number;
}

export type UserRole = 'guest' | 'author' | 'admin';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  avatarInitials: string;
  bio?: string;
  token?: string;
  isAdmin: boolean;
}
