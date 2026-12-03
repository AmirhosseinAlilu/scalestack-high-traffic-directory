<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\PostStatus;
use App\Enums\PostType;
use App\Models\Post;
use App\Services\InputSanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePostRequest extends FormRequest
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
        $routePost = $this->route('post');
        $postId = $routePost instanceof Post ? $routePost->id : $routePost;

        return [
            'title' => ['nullable', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('posts', 'slug')->ignore($postId)],
            'category_id' => ['nullable', 'exists:categories,id'],
            'excerpt' => ['nullable', 'string', 'max:1000'],
            'body' => ['nullable', 'string', 'max:100000'],
            'type' => ['nullable', Rule::enum(PostType::class)],
            'status' => ['nullable', Rule::enum(PostStatus::class)],
            'location_city' => ['nullable', 'string', 'max:100'],
            'budget_usd' => ['nullable', 'integer', 'min:0'],
            'reading_time_min' => ['nullable', 'integer', 'min:1', 'max:120'],
            'is_featured' => ['nullable', 'boolean'],
            'published_at' => ['nullable', 'date'],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'max:50'],
        ];
    }

    /**
     * Sanitize input fields against XSS and injection attacks.
     */
    protected function prepareForValidation(): void
    {
        $sanitized = [];

        if ($this->has('title')) {
            $sanitized['title'] = InputSanitizer::cleanPlainText((string) $this->title);
        }
        if ($this->has('excerpt')) {
            $sanitized['excerpt'] = InputSanitizer::cleanPlainText((string) $this->excerpt);
        }
        if ($this->has('body')) {
            $sanitized['body'] = InputSanitizer::cleanRichText((string) $this->body);
        }
        if ($this->has('location_city')) {
            $sanitized['location_city'] = InputSanitizer::cleanPlainText((string) $this->location_city);
        }
        if ($this->has('tags') && is_array($this->tags)) {
            $sanitized['tags'] = array_map(
                fn ($tag) => InputSanitizer::cleanPlainText((string) $tag),
                $this->tags
            );
        }

        $this->merge($sanitized);
    }
}
