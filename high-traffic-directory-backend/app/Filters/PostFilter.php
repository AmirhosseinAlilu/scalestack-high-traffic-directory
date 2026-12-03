<?php

declare(strict_types=1);

namespace App\Filters;

use App\Enums\DateRangeFilter;
use App\Enums\PostStatus;
use App\Enums\SortOption;
use App\Services\InputSanitizer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class PostFilter extends QueryFilter
{
    public function __construct(
        Request $request,
        private ?int $scopedAuthorId = null,
        private bool $canQueryNonPublishedStatuses = false,
    ) {
        parent::__construct($request);
    }

    /**
     * Apply the post filters in a clean pipeline while enforcing visibility bounds.
     */
    public function apply(Builder $builder): Builder
    {
        $requestedStatus = $this->has('status') ? (string) $this->get('status') : null;

        if ($this->canQueryNonPublishedStatuses && $requestedStatus !== null) {
            $builder->where('status', $requestedStatus);

            if ($requestedStatus !== PostStatus::PUBLISHED->value && $this->scopedAuthorId !== null) {
                $builder->where('author_id', $this->scopedAuthorId);
            }
        } else {
            $builder->where('status', PostStatus::PUBLISHED->value);
        }

        if ($this->has('q')) {
            $this->applySearch($builder, (string) $this->get('q'));
        }

        if ($this->has('type')) {
            $this->applyType($builder, (string) $this->get('type'));
        }

        if ($this->has('category')) {
            $this->applyCategory($builder, (string) $this->get('category'));
        }

        if ($this->has('tags')) {
            $this->applyTags($builder, $this->get('tags'));
        }

        if ($this->has('date_range')) {
            $this->applyDateRange($builder, (string) $this->get('date_range'));
        }

        $this->applySort($builder, (string) ($this->get('sort') ?? SortOption::LATEST->value));

        return $builder;
    }

    private function applySearch(Builder $builder, string $keyword): void
    {
        $keyword = trim($keyword);
        if ($keyword === '') {
            return;
        }

        $escaped = InputSanitizer::escapeLike($keyword);

        $builder->where(function (Builder $query) use ($escaped): void {
            $query->where('title', 'like', "%{$escaped}%")
                ->orWhere('excerpt', 'like', "%{$escaped}%");
        });
    }

    private function applyType(Builder $builder, string $type): void
    {
        $builder->where('type', $type);
    }

    private function applyCategory(Builder $builder, string $categorySlug): void
    {
        $builder->whereHas('category', function (Builder $query) use ($categorySlug): void {
            $query->where('slug', $categorySlug);
        });
    }

    private function applyTags(Builder $builder, mixed $tags): void
    {
        $tagSlugs = is_array($tags)
            ? $tags
            : array_filter(array_map('trim', explode(',', (string) $tags)));

        if (! empty($tagSlugs)) {
            $builder->whereHas('tags', function (Builder $query) use ($tagSlugs): void {
                $query->whereIn('slug', $tagSlugs);
            });
        }
    }

    private function applyDateRange(Builder $builder, string $range): void
    {
        match ($range) {
            DateRangeFilter::TWENTY_FOUR_HOURS->value => $builder->where('published_at', '>=', now()->subHours(24)),
            DateRangeFilter::SEVEN_DAYS->value => $builder->where('published_at', '>=', now()->subDays(7)),
            DateRangeFilter::THIRTY_DAYS->value => $builder->where('published_at', '>=', now()->subDays(30)),
            default => null,
        };
    }

    private function applySort(Builder $builder, string $sort): void
    {
        match ($sort) {
            SortOption::POPULAR->value => $builder->orderByDesc('views_count')->orderByDesc('id'),
            SortOption::DISCUSSED->value => $builder->orderByDesc('comments_count')->orderByDesc('id'),
            default => $builder->orderByDesc('published_at')->orderByDesc('id'),
        };
    }
}
