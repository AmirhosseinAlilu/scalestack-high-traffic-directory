<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use PDO;
use Tests\TestCase;

class DatabaseBackupRestoreTest extends TestCase
{
    public function test_sqlite_database_backup_creates_valid_recoverable_snapshot_and_replicates_offsite(): void
    {
        Storage::fake('s3');

        $tempDir = storage_path('framework/testing/backup_test_'.uniqid());
        File::ensureDirectoryExists($tempDir);

        $sourceDb = $tempDir.DIRECTORY_SEPARATOR.'source.sqlite';
        $backupDir = $tempDir.DIRECTORY_SEPARATOR.'backups';

        try {
            $pdo = new PDO("sqlite:{$sourceDb}");
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            $pdo->exec('CREATE TABLE sample_items (id INTEGER PRIMARY KEY, title TEXT NOT NULL)');
            $pdo->exec("INSERT INTO sample_items (title) VALUES ('ScaleStack backup integrity test')");
            unset($pdo);

            config([
                'database.default' => 'sqlite',
                'database.connections.sqlite.database' => $sourceDb,
            ]);

            $exitCode = Artisan::call('app:backup-database', [
                '--path' => $backupDir,
                '--disk' => 's3',
                '--keep' => 7,
            ]);

            $this->assertSame(0, $exitCode);

            $files = File::files($backupDir);
            $this->assertCount(1, $files);

            $restoredPdo = new PDO('sqlite:'.$files[0]->getPathname());
            $restoredTitle = $restoredPdo->query('SELECT title FROM sample_items WHERE id = 1')->fetchColumn();
            $this->assertSame('ScaleStack backup integrity test', $restoredTitle);
            unset($restoredPdo);

            $remotePath = 'backups/'.$files[0]->getFilename();
            Storage::disk('s3')->assertExists($remotePath);
        } finally {
            File::deleteDirectory($tempDir);
        }
    }
}
