<?php

declare(strict_types=1);

namespace App\Enums;

enum SortOption: string
{
    case POPULAR = 'popular';
    case LATEST = 'latest';
    case DISCUSSED = 'discussed';

    public function label(): string
    {
        return match ($this) {
            self::POPULAR => 'Most Popular',
            self::LATEST => 'Newest First',
            self::DISCUSSED => 'Most Discussed',
        };
    }
}
