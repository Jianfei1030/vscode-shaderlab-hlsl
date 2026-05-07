// Minimal vscode mock — only what tests import
export const workspace = {
    getConfiguration: () => ({ get: () => [] }),
    workspaceFolders: undefined as undefined,
    textDocuments: [] as unknown[],
    findFiles: async () => [],
    onDidSaveTextDocument: () => ({ dispose: () => {} }),
    onDidOpenTextDocument: () => ({ dispose: () => {} }),
};

export class Uri {
    static file(p: string) { return { fsPath: p, scheme: 'file' }; }
    static joinPath(base: { fsPath: string }, ...segs: string[]) {
        const path = require('path');
        return Uri.file(path.join(base.fsPath, ...segs));
    }
}

export class Position {
    constructor(public line: number, public character: number) {}
}

export class Range {
    constructor(public start: Position, public end: Position) {}
}

export class Location {
    constructor(public uri: { fsPath: string }, public range: Position | Range) {}
}

export class DocumentLink {
    constructor(public range: Range, public target: { fsPath: string }) {}
}

export class MarkdownString {
    value = '';
    appendCodeblock(code: string, _lang?: string) { this.value += code; }
}

export class Hover {
    constructor(public contents: MarkdownString, public range?: Range) {}
}

export const languages = {
    registerDefinitionProvider: () => ({ dispose: () => {} }),
    registerDocumentLinkProvider: () => ({ dispose: () => {} }),
    registerHoverProvider: () => ({ dispose: () => {} }),
};

export enum CompletionItemKind { Keyword = 17 }
