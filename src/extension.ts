import * as vscode from 'vscode';
import { IncludeDefinitionProvider, IncludeDocumentLinkProvider } from './providers/includeProvider';
import { HlslDefinitionProvider } from './providers/definitionProvider';
import { HlslHoverProvider } from './providers/hoverProvider';
import { getSymbolsForDocument, invalidateFile } from './providers/symbolIndexer';

const SELECTOR: vscode.DocumentSelector = [
    { language: 'shaderlab' },
    { language: 'hlsl' },
];

export function activate(ctx: vscode.ExtensionContext): void {
    const includeDefProvider = new IncludeDefinitionProvider();
    const includeLinkProvider = new IncludeDocumentLinkProvider();
    const definitionProvider = new HlslDefinitionProvider();
    const hoverProvider = new HlslHoverProvider();

    // Combined DefinitionProvider: try #include first, then symbol lookup
    const combinedDef: vscode.DefinitionProvider = {
        async provideDefinition(document, position, token) {
            const line = document.lineAt(position.line).text;
            if (/^[ \t]*#\s*include/.test(line)) {
                return includeDefProvider.provideDefinition(document, position);
            }
            return definitionProvider.provideDefinition(document, position);
        }
    };

    ctx.subscriptions.push(
        vscode.languages.registerDefinitionProvider(SELECTOR, combinedDef),
        vscode.languages.registerDocumentLinkProvider(SELECTOR, includeLinkProvider),
        vscode.languages.registerHoverProvider(SELECTOR, hoverProvider),
    );

    // Warm up symbols for already-open documents
    for (const doc of vscode.workspace.textDocuments) {
        if (isShaderDoc(doc)) getSymbolsForDocument(doc);
    }

    // Keep cache fresh on save
    ctx.subscriptions.push(
        vscode.workspace.onDidSaveTextDocument(doc => {
            if (isShaderDoc(doc)) {
                invalidateFile(doc.uri);
                getSymbolsForDocument(doc);
            }
        }),
        vscode.workspace.onDidOpenTextDocument(doc => {
            if (isShaderDoc(doc)) getSymbolsForDocument(doc);
        }),
    );
}

export function deactivate(): void {}

function isShaderDoc(doc: vscode.TextDocument): boolean {
    return doc.languageId === 'shaderlab' || doc.languageId === 'hlsl';
}
