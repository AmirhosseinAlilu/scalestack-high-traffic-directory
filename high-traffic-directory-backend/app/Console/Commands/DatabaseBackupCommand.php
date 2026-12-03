<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\SecurityAuditLogger;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use PDO;
use Symfony\Component\Process\Process;

class DatabaseBackupCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:backup-database
                            {--path= : Custom local backup directory path}
                            {--disk= : Optional Laravel Storage disk (e.g. s3) for offsite replication}
                            {--keep=7 : Retention period in days for old backups}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create a consistent database backup with offsite disk replication and retention pruning';

    public function __construct(private ?SecurityAuditLogger $auditLogger = null)
    {
        parent::__construct();
    }

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $backupDir = $this->option('path') ?: storage_path('app/private/backups');
        File::ensureDirectoryExists($backupDir);

        $connection = (string) config('database.default');
        $timestamp = now()->format('Y-m-d_H-i-s');
        $keepDays = max(1, (int) $this->option('keep'));
        $offsiteDisk = $this->option('disk') ?: env('BACKUP_DISK');

        $targetFile = match ($connection) {
            'sqlite' => $this->backupSqlite($backupDir, $timestamp),
            'mysql', 'mariadb' => $this->backupMysql($connection, $backupDir, $timestamp),
            default => null,
        };

        if ($targetFile === null) {
            $this->error("Database backup failed or driver '{$connection}' is unsupported.");

            return self::FAILURE;
        }

        if (is_string($offsiteDisk) && $offsiteDisk !== '' && $offsiteDisk !== 'local') {
            $remotePath = 'backups/'.basename($targetFile);
            $stream = fopen($targetFile, 'rb');
            if ($stream === false) {
                $this->error('Failed to open local backup file for offsite replication.');

                return self::FAILURE;
            }

            try {
                Storage::disk($offsiteDisk)->put($remotePath, $stream);
            } finally {
                fclose($stream);
            }
        }

        $this->pruneOldBackups($backupDir, $keepDays);
        $this->logBackup($connection, $targetFile, is_string($offsiteDisk) ? $offsiteDisk : null);
        $this->info("Database backup created: {$targetFile}");

        return self::SUCCESS;
    }

    private function backupSqlite(string $backupDir, string $timestamp): ?string
    {
        $sourceDb = (string) config('database.connections.sqlite.database');
        if ($sourceDb === ':memory:' || ! File::exists($sourceDb)) {
            return null;
        }

        $targetFile = $backupDir.DIRECTORY_SEPARATOR."backup_{$timestamp}.sqlite";
        $pdo = new PDO("sqlite:{$sourceDb}");
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $escapedTarget = str_replace("'", "''", $targetFile);
        $pdo->exec("VACUUM INTO '{$escapedTarget}'");

        return $targetFile;
    }

    private function backupMysql(string $connection, string $backupDir, string $timestamp): ?string
    {
        $host = (string) config("database.connections.{$connection}.host");
        $port = (string) config("database.connections.{$connection}.port", '3306');
        $database = (string) config("database.connections.{$connection}.database");
        $username = (string) config("database.connections.{$connection}.username");
        $password = (string) config("database.connections.{$connection}.password");

        $targetFile = $backupDir.DIRECTORY_SEPARATOR."backup_{$timestamp}.sql";

        $process = new Process([
            'mysqldump',
            '--single-transaction',
            '--quick',
            '--host='.$host,
            '--port='.$port,
            '--user='.$username,
            $database,
        ], null, [
            'MYSQL_PWD' => $password,
        ], null, 300);

        $process->run();

        if (! $process->isSuccessful()) {
            $this->error($process->getErrorOutput());

            return null;
        }

        File::put($targetFile, $process->getOutput());

        return $targetFile;
    }

    private function pruneOldBackups(string $directory, int $keepDays): void
    {
        $cutoff = now()->subDays($keepDays)->getTimestamp();

        foreach (File::files($directory) as $file) {
            if ($file->getMTime() < $cutoff) {
                File::delete($file->getPathname());
            }
        }
    }

    private function logBackup(string $driver, string $path, ?string $offsiteDisk): void
    {
        ($this->auditLogger ?? app(SecurityAuditLogger::class))->logAdminAction('database_backup', null, [
            'driver' => $driver,
            'backup_file' => basename($path),
            'size_bytes' => File::exists($path) ? File::size($path) : 0,
            'offsite_disk' => $offsiteDisk ?: 'local-only',
        ]);
    }
}
