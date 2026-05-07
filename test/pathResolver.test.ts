import * as path from 'path';
import * as fs from 'fs';
import {
    parsePackageManifest,
    resolveIncludePath,
    extractIncludes,
} from '../src/lib/pathResolver';

const FIXTURES = path.join(__dirname, 'fixtures');

// ---------------------------------------------------------------------------
// parsePackageManifest
// ---------------------------------------------------------------------------
describe('parsePackageManifest', () => {
    test('resolves file: entries to absolute paths', () => {
        const map = parsePackageManifest(FIXTURES);
        const key = 'com.unity.render-pipelines.papegame';
        expect(map[key]).toBeDefined();
        expect(path.isAbsolute(map[key])).toBe(true);
        // Should point to the fixture SRP directory
        expect(map[key]).toContain('com.unity.render-pipelines.papegame');
    });

    test('skips non-file: registry entries', () => {
        const map = parsePackageManifest(FIXTURES);
        expect(map['com.unity.render-pipelines.core']).toBeUndefined();
    });

    test('returns empty map when manifest does not exist', () => {
        const map = parsePackageManifest('/nonexistent/workspace');
        expect(Object.keys(map)).toHaveLength(0);
    });
});

// ---------------------------------------------------------------------------
// extractIncludes
// ---------------------------------------------------------------------------
describe('extractIncludes', () => {
    test('extracts package includes', () => {
        const text = [
            '#include "Packages/com.unity.render-pipelines.papegame/ShaderLibrary/Core.hlsl"',
            '#include "../Common.hlsl"',
            '// #include "commented.hlsl"',
            'half3 Foo() {}',
        ].join('\n');
        const includes = extractIncludes(text);
        expect(includes).toHaveLength(2);
        expect(includes[0].includePath).toBe('Packages/com.unity.render-pipelines.papegame/ShaderLibrary/Core.hlsl');
        expect(includes[0].lineIndex).toBe(0);
        expect(includes[1].includePath).toBe('../Common.hlsl');
        expect(includes[1].lineIndex).toBe(1);
    });

    test('handles angle-bracket includes', () => {
        const text = '#include <UnityCG.cginc>';
        const includes = extractIncludes(text);
        expect(includes[0].includePath).toBe('UnityCG.cginc');
    });

    test('handles indented includes', () => {
        const text = '    #include "Foo.hlsl"';
        const includes = extractIncludes(text);
        expect(includes).toHaveLength(1);
    });
});

// ---------------------------------------------------------------------------
// resolveIncludePath — Package path
// ---------------------------------------------------------------------------
describe('resolveIncludePath — package path', () => {
    const packageMap = parsePackageManifest(FIXTURES);
    const ctx = {
        currentFileDir: path.join(FIXTURES, 'ScriptableRenderPipeline',
            'com.unity.render-pipelines.papegame', 'Shaders'),
        packageMap,
    };

    test('resolves Packages/... to fixture disk path', () => {
        const includePath = 'Packages/com.unity.render-pipelines.papegame/ShaderLibrary/Character/ClothSurface.hlsl';
        const resolved = resolveIncludePath(includePath, ctx);
        expect(resolved).toBeDefined();
        expect(fs.existsSync(resolved!)).toBe(true);
    });

    test('returns undefined for unknown package', () => {
        const resolved = resolveIncludePath('Packages/com.unknown.pkg/Foo.hlsl', ctx);
        expect(resolved).toBeUndefined();
    });
});

// ---------------------------------------------------------------------------
// resolveIncludePath — relative path
// ---------------------------------------------------------------------------
describe('resolveIncludePath — relative path', () => {
    const packageMap = parsePackageManifest(FIXTURES);
    const characterDir = path.join(
        FIXTURES, 'ScriptableRenderPipeline',
        'com.unity.render-pipelines.papegame', 'ShaderLibrary', 'Character',
    );

    test('resolves bare filename in same directory', () => {
        const ctx = { currentFileDir: characterDir, packageMap };
        const resolved = resolveIncludePath('ClothSurface.hlsl', ctx);
        expect(resolved).toBeDefined();
        expect(fs.existsSync(resolved!)).toBe(true);
    });

    test('returns undefined for non-existent relative path', () => {
        const ctx = { currentFileDir: characterDir, packageMap };
        const resolved = resolveIncludePath('NonExistent.hlsl', ctx);
        expect(resolved).toBeUndefined();
    });

    test('resolves via extraIncludePaths', () => {
        const ctx = {
            currentFileDir: FIXTURES,
            packageMap,
            extraIncludePaths: [characterDir],
        };
        const resolved = resolveIncludePath('ClothSurface.hlsl', ctx);
        expect(resolved).toBeDefined();
        expect(fs.existsSync(resolved!)).toBe(true);
    });
});
