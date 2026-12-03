<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

class SecureFileUploadService
{
    /**
     * Allowed MIME types for uploaded media.
     *
     * @var list<string>
     */
    public const ALLOWED_MIME_TYPES = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
    ];

    /**
     * Allowed storage subdirectories to prevent path traversal.
     *
     * @var list<string>
     */
    public const ALLOWED_DIRECTORIES = [
        'uploads',
        'avatars',
        'posts',
    ];

    /**
     * Maximum allowed file size in bytes (5 MB).
     */
    public const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

    /**
     * Maximum allowed pixel width or height (image bomb guard).
     */
    public const MAX_DIMENSION_PX = 6000;

    /**
     * Securely validate, re-encode (stripping EXIF/polyglots), and store an uploaded image.
     *
     * @throws InvalidArgumentException
     */
    public function storeImage(UploadedFile $file, string $directory = 'uploads'): string
    {
        if (! in_array($directory, self::ALLOWED_DIRECTORIES, true)) {
            throw new InvalidArgumentException('Invalid storage directory.');
        }

        if ($file->getSize() > self::MAX_FILE_SIZE_BYTES) {
            throw new InvalidArgumentException('File exceeds maximum allowed size (5 MB).');
        }

        $mime = $file->getMimeType();
        if (! in_array($mime, self::ALLOWED_MIME_TYPES, true)) {
            throw new InvalidArgumentException('Unsupported file format. Only JPEG, PNG, WEBP, and GIF images are allowed.');
        }

        $realPath = $file->getRealPath();
        $imageInfo = $realPath ? @getimagesize($realPath) : false;
        if ($imageInfo === false) {
            throw new InvalidArgumentException('Uploaded file is not a valid image.');
        }

        [$width, $height] = $imageInfo;
        if ($width <= 0 || $height <= 0 || $width > self::MAX_DIMENSION_PX || $height > self::MAX_DIMENSION_PX) {
            throw new InvalidArgumentException('Image dimensions exceed allowed limits.');
        }

        $extension = match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
            default => throw new InvalidArgumentException('Unsupported file format.'),
        };

        $filename = Str::random(40).'.'.$extension;
        $storagePath = "{$directory}/{$filename}";

        if (extension_loaded('gd') && $realPath !== false) {
            $cleanBinary = $this->reencodeImage($realPath, $mime, $width, $height);
            Storage::disk('public')->put($storagePath, $cleanBinary);
        } else {
            $storedPath = $file->storeAs($directory, $filename, 'public');
            $storagePath = $storedPath ?: $storagePath;
        }

        return Storage::disk('public')->url($storagePath);
    }

    /**
     * Re-encode image with GD to strip EXIF metadata and embedded polyglot payloads.
     */
    private function reencodeImage(string $realPath, string $mime, int $width, int $height): string
    {
        $source = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png' => @imagecreatefrompng($realPath),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($realPath) : false,
            'image/gif' => @imagecreatefromgif($realPath),
            default => false,
        };

        if ($source === false) {
            throw new InvalidArgumentException('Image structure is corrupted or cannot be processed.');
        }

        $canvas = imagecreatetruecolor($width, $height);
        if ($canvas === false) {
            imagedestroy($source);
            throw new InvalidArgumentException('Failed to initialize image canvas.');
        }

        if (in_array($mime, ['image/png', 'image/webp', 'image/gif'], true)) {
            imagealphablending($canvas, false);
            imagesavealpha($canvas, true);
            $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
            if ($transparent !== false) {
                imagefill($canvas, 0, 0, $transparent);
            }
        }

        imagecopy($canvas, $source, 0, 0, 0, 0, $width, $height);

        ob_start();
        $written = match ($mime) {
            'image/jpeg' => imagejpeg($canvas, null, 90),
            'image/png' => imagepng($canvas, null, 6),
            'image/webp' => function_exists('imagewebp') ? imagewebp($canvas, null, 90) : imagepng($canvas, null, 6),
            'image/gif' => imagegif($canvas),
            default => false,
        };
        $binary = (string) ob_get_clean();

        imagedestroy($source);
        imagedestroy($canvas);

        if (! $written || $binary === '') {
            throw new InvalidArgumentException('Failed to generate sanitized image binary.');
        }

        return $binary;
    }
}
