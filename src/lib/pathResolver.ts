import * as path from 'path';
import * as fs from 'fs';

export interface PackageMap {
    [pkgName: string]: string; // pkgName -> absolute disk path
}

/**
 * Parse Packages/manifest.json and return a map of local package names to their
 * absolute disk paths. Only "file:..." entries are resolved; registry packages are skipped.
 */
export function parsePackageManifest(workspaceRoot: string): PackageMap {
    const manifestPath = path.join(workspaceRoot, 'Packages', 'manifest.json');
    if (!fs.existsSync(manifestPath)) return {};

    let manifest: { dependencies?: Record<string, string> };
    try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch {
        return {};
    }

    const result: PackageMap = {};
    const packagesDir = path.join(workspaceRoot, 'Packages');
    for (const [pkgName, version] of Object.entries(manifest.dependencies ?? {})) {
        if (typeof version === 'string' && version.startsWith('file:')) {
            const rel = version.slice(5);
            result[pkgName] = path.resolve(packagesDir, rel);
        }
    }
    return result;
}

export interface ResolveContext {
    /** Absolute path of the directory containing the file being edited */
    currentFileDir: string;
    /** Result of parsePackageManifest for the workspace */
    packageMap: PackageMap;
    /** Additional search paths (from user config) */
    extraIncludePaths?: string[];
}

/**
 * Resolve a #include path string to an absolute file path.
 * Returns undefined if the file cannot be found.
 */
export function resolveIncludePath(includePath: string, ctx: ResolveContext): string | undefined {
    // Packages/com.xxx/Rest/File.hlsl
    const pkgMatch = includePath.match(/^Packages\/([^/]+)\/(.+)$/);
    if (pkgMatch) {
        const pkgName = pkgMatch[1];
        const rest = pkgMatch[2];
        const pkgRoot = ctx.packageMap[pkgName];
        if (pkgRoot) {
            const candidate = path.join(pkgRoot, rest);
            if (fs.existsSync(candidate)) return candidate;
        }
        return undefined;
    }

    // Relative or bare name — search current file dir first
    const direct = path.resolve(ctx.currentFileDir, includePath);
    if (fs.existsSync(direct)) return direct;

    // Extra include paths
    for (const extra of ctx.extraIncludePaths ?? []) {
        const candidate = path.resolve(extra, includePath);
        if (fs.existsSync(candidate)) return candidate;
    }

    return undefined;
}

/**
 * Extract all #include paths from HLSL/ShaderLab source text.
 * Returns array of { includePath, lineIndex }.
 */
export function extractIncludes(text: string): Array<{ includePath: string; lineIndex: number }> {
    const results: Array<{ includePath: string; lineIndex: number }> = [];
    const re = /^[ \t]*#\s*include\s+["<]([^">]+)[">]/gm;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
        const lineIndex = text.substring(0, m.index).split('\n').length - 1;
        results.push({ includePath: m[1], lineIndex });
    }
    return results;
}
