import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { shouldExclude } from '../utils/filters.js';

export interface DuplicateSettings {
    /**
     * Minimum file size in bytes to consider for duplication.
     * Defaults to 0 (all sizes).
     */
    minSize?: number;
}

export interface DuplicateFileResult {
    /** SHA-256 hash of the file contents */
    hash: string;
    /** List of file paths that have identical content */
    files: string[];
    /** Size of the files in bytes */
    size: number;
}

/**
 * Recursively walks a directory and yields file paths that should not be excluded.
 * 
 * @param dirPath The directory path to walk.
 */
export async function* walkDirectory(dirPath: string): AsyncGenerator<string> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
            if (!shouldExclude(fullPath, true)) {
                yield* walkDirectory(fullPath);
            }
        } else if (entry.isFile()) {
            if (!shouldExclude(fullPath, false)) {
                yield fullPath;
            }
        }
    }
}

/**
 * Gets a SHA-256 hash of a file's contents for duplicate detection.
 */
async function hashFile(filePath: string): Promise<string> {
    const content = await fs.readFile(filePath);
    return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Detects duplicate files in a given directory using heuristics.
 * Groups by file size first, then compares hashes to be efficient.
 * 
 * @param dirPath The directory to scan for duplicates.
 * @param options Settings for the duplicate detection.
 */
export async function detectDuplicates(
    dirPath: string,
    options: DuplicateSettings = {}
): Promise<DuplicateFileResult[]> {
    const minSize = options.minSize || 0;

    // Group files by size first as a quick heuristic filter
    const sizeMap = new Map<number, string[]>();

    for await (const filePath of walkDirectory(dirPath)) {
        try {
            const stats = await fs.stat(filePath);
            if (stats.size >= minSize) {
                const group = sizeMap.get(stats.size) || [];
                group.push(filePath);
                sizeMap.set(stats.size, group);
            }
        } catch (error) {
            console.warn(`Could not stat file: ${filePath}`, error);
        }
    }

    const duplicates: DuplicateFileResult[] = [];

    // For files with the exact same size, compare their full content hashes
    for (const [size, files] of sizeMap.entries()) {
        if (files.length > 1) {
            const hashMap = new Map<string, string[]>();

            for (const file of files) {
                try {
                    const hash = await hashFile(file);
                    const group = hashMap.get(hash) || [];
                    group.push(file);
                    hashMap.set(hash, group);
                } catch (error) {
                    console.warn(`Could not hash file: ${file}`, error);
                }
            }

            // Any hash group with more than 1 file is a set of duplicates
            for (const [hash, hashedFiles] of hashMap.entries()) {
                if (hashedFiles.length > 1) {
                    duplicates.push({
                        hash,
                        files: hashedFiles,
                        size
                    });
                }
            }
        }
    }

    return duplicates;
}

/**
 * Normalizes content by removing whitespace and comments (simple heuristic).
 */
function normalizeContent(content: string): string {
    // Remove block comments, line comments, and all whitespace
    return content
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
        .replace(/\s+/g, '');
}

/**
 * Detects duplicates by ignoring formatting and comments.
 */
export async function detectFuzzyDuplicates(
    dirPath: string
): Promise<DuplicateFileResult[]> {
    const hashMap = new Map<string, string[]>();

    for await (const filePath of walkDirectory(dirPath)) {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const normalized = normalizeContent(content);

            // Skip empty files or files that are entirely comments/whitespace
            if (!normalized) continue;

            const hash = crypto.createHash('sha256').update(normalized).digest('hex');

            const group = hashMap.get(hash) || [];
            group.push(filePath);
            hashMap.set(hash, group);
        } catch (error) {
            console.warn(`Could not read file for fuzzy match: ${filePath}`, error);
        }
    }

    const duplicates: DuplicateFileResult[] = [];
    for (const [hash, files] of hashMap.entries()) {
        if (files.length > 1) {
            duplicates.push({
                hash,
                files,
                size: 0 // Original sizes may vary, defaulting to 0
            });
        }
    }

    return duplicates;
}

export interface ProjectStats {
    fileCounts: Record<string, number>;
    totalLines: number;
}

/**
 * Returns the total number of files per extension and total lines of code.
 */
export async function getProjectStats(dirPath: string): Promise<ProjectStats> {
    const stats: ProjectStats = {
        fileCounts: {},
        totalLines: 0
    };

    for await (const filePath of walkDirectory(dirPath)) {
        const ext = path.extname(filePath).toLowerCase() || 'no-extension';
        stats.fileCounts[ext] = (stats.fileCounts[ext] || 0) + 1;

        try {
            const content = await fs.readFile(filePath, 'utf-8');
            stats.totalLines += content.split('\n').length;
        } catch (error) {
            console.warn(`Could not read file for line count: ${filePath}`, error);
        }
    }

    return stats;
}
