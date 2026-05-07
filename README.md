# ShaderLab & HLSL

A lightweight VS Code extension providing full language support for Unity ShaderLab and HLSL files — syntax highlighting, `#include` navigation, and symbol-aware go-to-definition.

Designed as a drop-in replacement for the unmaintained [amlovey/shaderlabvscode](https://marketplace.visualstudio.com/items?itemName=amlovey.shaderlabvscode). Implemented directly against the VS Code API (no LSP server), so it starts instantly with zero dependencies.

## Features

| Feature | Details |
|---|---|
| **Syntax highlighting** | `.shader`, `.hlsl`, `.cginc`, `.hlsli`, `.compute` — including embedded HLSL inside `HLSLPROGRAM` / `CGPROGRAM` blocks in ShaderLab |
| **`#include` clickable links** | Ctrl+Click on any `#include` path to open the target file |
| **`#include` go-to-definition** | F12 on `#include` resolves and jumps to the included file (line 1) |
| **Symbol go-to-definition** | F12 on any function, struct, or cbuffer name jumps to its definition — searches the current file first, then lazily scans the workspace |
| **Hover signatures** | Hover over a symbol to see its full declaration line |
| **Auto-completion helpers** | Bracket matching, auto-closing pairs, auto-indentation, comment toggling |

## Configuration

| Setting | Type | Default | Description |
|---|---|---|---|
| `shaderlabHlsl.extraIncludePaths` | `string[]` | `[]` | Additional directories to search when resolving `#include` directives |

Add extra include paths in VS Code Settings (JSON):

```json
{
  "shaderlabHlsl.extraIncludePaths": [
    "${workspaceFolder}/ShaderLibrary",
    "${workspaceFolder}/../CommonShaders"
  ]
}
```

## Include Path Resolution

When you Ctrl+Click or F12 on an `#include` directive, the extension resolves the path using three strategies in order:

| Strategy | Example | How it works |
|---|---|---|
| **Unity Package** | `"Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"` | Reads your project's `Packages/manifest.json`, resolves `"file:..."` entries to absolute disk paths |
| **Relative** | `"../Core.hlsl"` or `"Common.hlsl"` | Resolved relative to (or within) the current file's directory |
| **Extra paths** | Any bare name | Searched in each directory from `shaderlabHlsl.extraIncludePaths` in order |

> **Note:** Angle-bracket includes like `#include "UnityCG.cginc"` are detected but typically not resolved, since they refer to Unity's built-in cginc files that aren't on disk.

## Installation

### From VS Code Marketplace

Search for **ShaderLab & HLSL** (`jfzhou.shaderlab-hlsl`) in the Extensions view and click Install.

### From `.vsix`

```bash
npx vsce package
code --install-extension shaderlab-hlsl-*.vsix
```

### Development

```bash
git clone https://github.com/<your-username>/vscode-shaderlab-hlsl.git
cd vscode-shaderlab-hlsl
npm install
```

Press **F5** in VS Code to launch an Extension Development Host window.

## Architecture

```
src/
  extension.ts            # Entry point: activate(), register all providers
  lib/
    pathResolver.ts       # #include path resolution (pure functions, Jest-testable)
    symbolParser.ts       # HLSL symbol extraction (pure functions, Jest-testable)
  providers/
    includeProvider.ts    # #include DocumentLink + Definition providers
    definitionProvider.ts # F12 symbol lookup (current file → workspace scan)
    hoverProvider.ts      # Hover → function signature display
    symbolIndexer.ts      # Per-file symbol cache with lazy loading + invalidation
syntaxes/
  shaderlab.tmLanguage.json  # TextMate grammar for ShaderLab (embedded HLSL)
  hlsl.tmLanguage.json       # TextMate grammar for HLSL
test/
  pathResolver.test.ts
  symbolParser.test.ts
  fixtures/             # Fake Unity project for integration testing
  __mocks__/vscode.ts   # Minimal vscode API mock for Jest
```

The core design principle: **pure logic in `src/lib/`, VS Code plumbing in `src/providers/`**. The library modules have zero `vscode` dependency, so they run in Jest tests without a VS Code instance.

### Symbol Parsing

HLSL symbols are extracted via regex rather than a full parser. The rules:

- Function definitions must start at **column 0** (no leading whitespace anchor)
- Lines beginning with control-flow keywords (`return`, `if`, `for`, `while`, etc.) are excluded
- ALL_CAPS identifiers are treated as macro invocations and skipped
- Structs, cbuffers, and tbuffers are matched by `{` block patterns

This is fast and works for 95%+ of real-world shaders, but won't handle deeply nested preprocessor tricks.

## Testing

```bash
npm test
```

29 test cases covering:

- Include path resolution (relative, package, extra paths)
- Symbol extraction (functions, structs, cbuffers)
- False-positive guards (control-flow keywords, ALL_CAPS macros)

## Known Limitations

- Angle-bracket includes (`#include "UnityCG.cginc"`) are not resolved to files
- Symbol indexing is lazy: the first cross-file F12 triggers a workspace scan (up to 500 shader files, first 10 matches)
- No macro expansion, template instantiation, or compiler-level semantic analysis
- Hover signatures only show symbols defined in the current file (not workspace-wide)

## Why We Need Token Support — And Where This Is Going

The current release solves the basics: syntax highlighting works, `#include` navigation works, go-to-definition works. **But the real opportunity is much bigger.**

Every Unity developer who opens a `.shader` file today is flying blind compared to C# developers in the same IDE. C# has Roslyn — a full compiler-as-a-service giving you instant type inference, refactoring, error squiggles. HLSL has nothing. We believe AI can close that gap without building a full HLSL compiler.

**What we want to build, and why it needs tokens:**

| What | How AI Makes It Possible | Token Cost |
|---|---|---|
| **Intelligent completion** | Parse Unity's ~500 built-in cginc files, understand conditional compilation (`#if SHADER_API_D3D11`), type aliases, and platform variants — then generate a structured completion database | Hundreds of thousands of tokens per Unity version |
| **Multi-agent diagnostics** | Four specialized agents (Parser, Semantic, Performance, Render Pipeline) each analyze shader code in parallel, catching GPU anti-patterns like unnecessary `tex2D` in loops, dynamic branching in fragment shaders, and URP/HDRP migration issues | Each edit triggers 4x parallel analysis — token-heavy but fast |
| **Legacy shader migration** | Feed a Built-in RP `.shader`, get back a complete URP equivalent with pass mapping, property translation, and HLSLPROGRAM wrapping. Requires long-chain reasoning across the entire file | Deep context window per file, iterative refinement |
| **Cross-file refactoring** | Change a function signature in `Core.hlsl`, trace the call graph across all `.shader` files in the project, auto-update every caller | Workspace-scale analysis |

The TypeScript plumbing is done — the VS Code extension architecture, symbol indexer, path resolver are all in place. The bottleneck is **building ground-truth understanding of Unity's shader ecosystem**. That means parsing tens of thousands of lines of Unity source, generating test fixtures, training agent prompts on real shader bugs. Token sponsorship would accelerate this from months to weeks, and enable parallel analysis across Built-in RP, URP, and HDRP simultaneously.

This would become the first AI-powered, open-source shader IDE for Unity — free for every game developer.

---

## License

MIT. The TextMate grammar files are derived from [tgjones/shaders-tmLanguage](https://github.com/tgjones/shaders-tmLanguage) under the MIT license.
