import * as vscode from 'vscode';
import { getSymbolsForDocument } from './symbolIndexer';

export class HlslHoverProvider implements vscode.HoverProvider {
    provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
    ): vscode.ProviderResult<vscode.Hover> {
        const wordRange = document.getWordRangeAtPosition(position, /\w[\w\d_]*/);
        if (!wordRange) return undefined;
        const word = document.getText(wordRange);

        const symbols = getSymbolsForDocument(document);
        const match = symbols.find(s => s.name === word);
        if (!match) return undefined;

        const md = new vscode.MarkdownString();
        md.appendCodeblock(match.signature, 'hlsl');
        return new vscode.Hover(md, wordRange);
    }
}
