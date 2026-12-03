<?php

declare(strict_types=1);

namespace App\Enums;

enum DateRangeFilter: string
{
    case TWENTY_FOUR_HOURS = '24h';
    case SEVEN_DAYS = '7d';
    case THIRTY_DAYS = '30d';
    case ALL = 'all';

    public function label(): string
    {
        return match ($this) {
            self::TWENTY_FOUR_HOURS => 'Last 24 Hours',
            self::SEVEN_DAYS => 'Last 7 Days',
            self::THIRTY_DAYS => 'Last 30 Days',
            self::ALL => 'All Time',
        };
    }
}
