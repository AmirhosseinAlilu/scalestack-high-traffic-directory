<?php

declare(strict_types=1);

namespace App\Filters;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

abstract class QueryFilter
{
    public function __construct(protected Request $request)
    {
    }

    /**
     * Apply the filters to Eloquent Builder.
     *
     * @param Builder $builder
     * @return Builder
     */
    abstract public function apply(Builder $builder): Builder;

    /**
     * Get all request filters.
     *
     * @return array<string, mixed>
     */
    public function filters(): array
    {
        return $this->request->all();
    }

    public function has(string $key): bool
    {
        return $this->request->filled($key);
    }

    public function get(string $key, mixed $default = null): mixed
    {
        return $this->request->query($key, $default);
    }
}
