<?php

declare(strict_types=1);

namespace App\Services;

use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

class InputSanitizer
{
    private static ?HtmlSanitizer $richTextSanitizer = null;

    /**
     * Clean plain text input (e.g. titles, tags, cities, names), stripping executable tags and markup.
     */
    public static function cleanPlainText(?string $input): string
    {
        if ($input === null) {
            return '';
        }

        // First drop dangerous executable blocks including their inner payloads via DOM-based sanitizer
        $sanitizedHtml = self::getRichTextSanitizer()->sanitize($input);

        return trim(strip_tags($sanitizedHtml));
    }

    /**
     * Sanitize rich HTML text using Symfony's strict allowlist DOM HTML Sanitizer (zero regex bypasses).
     */
    public static function cleanRichText(?string $html): string
    {
        if ($html === null) {
            return '';
        }

        return trim(self::getRichTextSanitizer()->sanitize($html));
    }

    /**
     * Escape special LIKE characters (% and _) to prevent SQL LIKE wildcard injection attacks.
     */
    public static function escapeLike(string $keyword): string
    {
        return addcslashes($keyword, '%_\\');
    }

    private static function getRichTextSanitizer(): HtmlSanitizer
    {
        if (self::$richTextSanitizer === null) {
            $config = (new HtmlSanitizerConfig)
                ->allowSafeElements()
                ->allowLinkSchemes(['https', 'http', 'mailto'])
                ->allowMediaSchemes(['https', 'http'])
                ->allowRelativeLinks()
                ->allowRelativeMedias()
                ->dropElement('script')
                ->dropElement('style')
                ->dropElement('iframe')
                ->dropElement('object')
                ->dropElement('embed')
                ->dropElement('applet')
                ->dropElement('meta')
                ->dropElement('link')
                ->dropElement('form')
                ->dropElement('svg')
                ->dropElement('math')
                ->withMaxInputLength(100_000);

            self::$richTextSanitizer = new HtmlSanitizer($config);
        }

        return self::$richTextSanitizer;
    }
}
