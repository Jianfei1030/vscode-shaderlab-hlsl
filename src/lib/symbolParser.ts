export interface SymbolEntry {
    name: string;
    line: number;       // 0-based line index
    signature: string;  // trimmed source line
}

// Matches function definitions: [inline] ReturnType FuncName(
// Anchored at column 0 (no leading whitespace) — HLSL functions are always at global scope.
// Indented lines are inside function bodies and cannot be definitions.
const FUNC_RE = /^(?:inline[ \t]+)?([A-Z_a-z]\w*(?:[ \t]*<[^>]*>)?(?:[ \t]+[A-Z_a-z]\w*)+)[ \t]*\(/gm;

// Matches struct / cbuffer / tbuffer declarations
const STRUCT_RE = /^[ \t]*(?:struct|cbuffer|tbuffer)[ \t]+([A-Z_a-z]\w*)[ \t]*(?:\{|$)/gm;

/**
 * Parse HLSL/ShaderLab source text and extract all function and struct definitions.
 * Pure function — no file I/O, no vscode dependency.
 */
export function parseSymbols(text: string): SymbolEntry[] {
    const lines = text.split('\n');
    const symbols: SymbolEntry[] = [];

    function runRegex(re: RegExp, nameGroup: number): void {
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(text)) !== null) {
            const name = extractFunctionName(m[nameGroup]);
            if (!name) continue;
            const lineIndex = text.substring(0, m.index).split('\n').length - 1;
            symbols.push({
                name,
                line: lineIndex,
                signature: lines[lineIndex]?.trim() ?? '',
            });
        }
    }

    runRegex(new RegExp(FUNC_RE.source, 'gm'), 1);
    runRegex(new RegExp(STRUCT_RE.source, 'gm'), 1);
    return symbols;
}

/**
 * Given a match group like "half3 MyFunction" or "inline void Foo",
 * extract the last identifier (the function name).
 */
function extractFunctionName(group: string): string | undefined {
    const parts = group.trim().split(/\s+/);
    const last = parts[parts.length - 1];
    const first = parts[0];
    // Control-flow keywords as first word (e.g. `return half4(` at col 0) or last word
    const keywords = new Set([
        'if', 'else', 'for', 'while', 'do', 'switch', 'return',
        'break', 'continue', 'discard', 'case', 'default',
    ]);
    if (keywords.has(first) || keywords.has(last)) return undefined;
    // All-caps identifiers are macros (SCREAMING_SNAKE_CASE), not user function definitions
    if (/^[A-Z][A-Z0-9_]*$/.test(last)) return undefined;
    return last;
}

/**
 * Find all symbols matching a given name.
 */
export function findSymbols(text: string, name: string): SymbolEntry[] {
    return parseSymbols(text).filter(s => s.name === name);
}
