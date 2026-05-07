import * as vscode from 'vscode';
import * as path from 'path';
import {
    parsePackageManifest,
    resolveIncludePath as resolveIncludePathPure,
    extractIncludes,
    PackageMap,
} from '../lib/pathResolver';

// Cache per workspace root
const pkgMapCache = new Map<string, PackageMap>();

function getPackageMap(): PackageMap {
    const folders = vscode.workspace.workspaceFolders ?? [];
    const merged: PackageMap = {};
    for (const folder of folders) {
        const root = folder.uri.fsPath;
        if (!pkgMapCache.has(root)) {
            pkgMapCache.set(root, parsePackageManifest(root));
        }
        Object.assign(merged, pkgMapCache.get(root));
    }
    return merged;
}

function makeContext(documentUri: vscode.Uri) {
    const extraIncludePaths: string[] =
        vscode.workspace.getConfiguration('shaderlabHlsl').get('extraIncludePaths') ?? [];
    return {
        currentFileDir: path.dirname(documentUri.fsPath),
        packageMap: getPackageMap(),
        extraIncludePaths,
    };
}

export class IncludeDefinitionProvider implements vscode.DefinitionProvider {
    provideDefinition(
        document: vscode.TextDocument,
        position: vscode.Position,
    ): vscode.ProviderResult<vscode.Location> {
        const line = document.lineAt(position.line).text;
        const m = line.match(/^[ \t]*#\s*include\s+["<]([^">]+)[">]/);
        if (!m) return undefined;

        const resolved = resolveIncludePathPure(m[1], makeContext(document.uri));
        if (!resolved) return undefined;

        return new vscode.Location(vscode.Uri.file(resolved), new vscode.Position(0, 0));
    }
}

export class IncludeDocumentLinkProvider implements vscode.DocumentLinkProvider {
    provideDocumentLinks(document: vscode.TextDocument): vscode.DocumentLink[] {
        const ctx = makeContext(document.uri);
        const text = document.getText();
        return extractIncludes(text).flatMap(({ includePath, lineIndex }) => {
            const resolved = resolveIncludePathPure(includePath, ctx);
            if (!resolved) return [];
            const lineText = document.lineAt(lineIndex).text;
            const col = lineText.indexOf(includePath);
            if (col < 0) return [];
            const range = new vscode.Range(
                new vscode.Position(lineIndex, col),
                new vscode.Position(lineIndex, col + includePath.length),
            );
            return [new vscode.DocumentLink(range, vscode.Uri.file(resolved))];
        });
    }
}

/** Call when a workspace folder is added/removed to clear the cache. */
export function invalidatePackageCache(): void {
    pkgMapCache.clear();
}
