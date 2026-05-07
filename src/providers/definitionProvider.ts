import * as vscode from 'vscode';
import { getSymbolsForDocument, getSymbolsForFile } from './symbolIndexer';

const SHADER_GLOB = '**/*.{hlsl,cginc,hlsli,shader,compute}';

export class HlslDefinitionProvider implements vscode.DefinitionProvider {
    async provideDefinition(
        document: vscode.TextDocument,
        position: vscode.Position,
    ): Promise<vscode.Location | vscode.Location[] | undefined> {
        const wordRange = document.getWordRangeAtPosition(position, /\w[\w\d_]*/);
        if (!wordRange) return undefined;
        const word = document.getText(wordRange);
        if (!word) return undefined;

        // 1. Current document first
        const locations: vscode.Location[] = getSymbolsForDocument(document)
            .filter(s => s.name === word)
            .map(s => new vscode.Location(document.uri, new vscode.Position(s.line, 0)));

        if (locations.length > 0) return locations;

        // 2. Lazy workspace search
        const files = await vscode.workspace.findFiles(SHADER_GLOB, '**/node_modules/**', 500);
        for (const uri of files) {
            if (uri.fsPath === document.uri.fsPath) continue;
            const symbols = await getSymbolsForFile(uri);
            for (const s of symbols) {
                if (s.name === word) {
                    locations.push(new vscode.Location(uri, new vscode.Position(s.line, 0)));
                }
            }
            if (locations.length >= 10) break;
        }

        return locations.length > 0 ? locations : undefined;
    }
}
