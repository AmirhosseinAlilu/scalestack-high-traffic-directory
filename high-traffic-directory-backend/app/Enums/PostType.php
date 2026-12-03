<?php

declare(strict_types=1);

namespace App\Enums;

enum PostType: string
{
    case ARTICLE = 'article';
    case LISTING = 'listing';
    case PRODUCT = 'product';

    public function label(): string
    {
        return match ($this) {
            self::ARTICLE => 'Engineering Article',
            self::LISTING => 'Job & Contract Listing',
            self::PRODUCT => 'Developer Tool & Product',
        };
    }
}
