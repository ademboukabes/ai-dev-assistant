import path from 'path';

const defaultIgnoredDirs = new Set([
    'node_modules',
    '.git',
    '.svn',
    '.hg',
    'dist',
    'build',
    'out',
    '.idea',
    '.vscode'
]);

export function isIgnoredDirectory(dirName: string): boolean {
    return defaultIgnoredDirs.has(dirName);
}

// Simple heuristic for binary files based on extension
const binaryExtensions = new Set([
    // Images
    '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.tiff', '.ico', '.webp',
    // Documents
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    // Executables & Libraries
    '.exe', '.dll', '.so', '.dylib', '.bin',
    // Archives
    '.zip', '.tar', '.gz', '.7z', '.rar',
    // Media
    '.mp4', '.mp3', '.avi', '.mov', '.wmv', '.mkv', '.webm',
    // Fonts
    '.woff', '.woff2', '.ttf', '.eot', '.otf',
    // Compiled code
    '.class', '.jar', '.pyc', '.pyo', '.pyd',
    // Databases
    '.sqlite', '.db'
]);

export function isBinaryFile(filePath: string): boolean {
    const ext = path.extname(filePath).toLowerCase();
    return binaryExtensions.has(ext);
}

/**
 * Determines if a file or directory should be excluded from analysis.
 */
export function shouldExclude(filePath: string, isDirectory: boolean): boolean {
    const baseName = path.basename(filePath);
    
    if (isDirectory) {
        return isIgnoredDirectory(baseName);
    }
    
    return isBinaryFile(filePath);
}
