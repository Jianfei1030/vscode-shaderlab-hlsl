import * as vscode from 'vscode';
import * as fs from 'fs';
import { parseSymbols, SymbolEntry } from '../lib/symbolParser';

export type { SymbolEntry };

// Per-file cache: fsPath -> { version, symbols }
// version === -1 means parsed from disk (not an open document)
const fileCache = new Map<string, { version: number; symbols: SymbolEntry[] }>();

export function getSymbolsForDocument(document: vscode.TextDocument): SymbolEntry[] {
    const cached = fileCache.get(document.uri.fsPath);
    if (cached && cached.version === document.version) return cached.symbols;
    const symbols = parseSymbols(document.getText());
    fileCache.set(document.uri.fsPath, { version: document.version, symbols });
    return symbols;
}

export async function getSymbolsForFile(uri: vscode.Uri): Promise<SymbolEntry[]> {
    const openDoc = vscode.workspace.textDocuments.find(d => d.uri.fsPath === uri.fsPath);
    if (openDoc) return getSymbolsForDocument(openDoc);

    const cached = fileCache.get(uri.fsPath);
    if (cached && cached.version === -1) return cached.symbols;

    let text: string;
    try {
        text = fs.readFileSync(uri.fsPath, 'utf8');
    } catch {
        return [];
    }
    const symbols = parseSymbols(text);
    fileCache.set(uri.fsPath, { version: -1, symbols });
    return symbols;
}

export function invalidateFile(uri: vscode.Uri): void {
    fileCache.delete(uri.fsPath);
}
