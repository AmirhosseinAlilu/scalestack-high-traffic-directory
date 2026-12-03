<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\DateRangeFilter;
use App\Enums\PostStatus;
use App\Enums\PostType;
use App\Enums\SortOption;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GetPostsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', Rule::enum(PostType::class)],
            'status' => ['nullable', Rule::enum(PostStatus::class)],
            'category' => ['nullable', 'string', 'max:100'],
            'tags' => ['nullable'],
            'date_range' => ['nullable', Rule::enum(DateRangeFilter::class)],
            'sort' => ['nullable', Rule::enum(SortOption::class)],
            'cursor' => ['nullable', 'string', 'max:255'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'use_cache' => ['nullable', 'boolean'],
            'simulate_n_plus_1' => ['nullable', 'boolean'],
        ];
    }
}
