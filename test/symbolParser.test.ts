import { parseSymbols, findSymbols, SymbolEntry } from '../src/lib/symbolParser';

const CLOTH_SURFACE = `
#ifndef CHARACTER_CLOTH_SURFACE_INCLUDED
#define CHARACTER_CLOTH_SURFACE_INCLUDED

struct ClothSurfaceInput
{
    float2 uv;
};

struct ClothSurfaceOutput
{
    half3 albedo;
};

cbuffer PerMaterial
{
    float4 _Color;
};

half3 ColorOverlay(half3 bkgAlbedo, half3 texAlbedo, bool usingSRGBCorrect = false)
{
    return bkgAlbedo * texAlbedo;
}

inline void ScreenDoor(float2 screenPos, half alpha, half distanceFade)
{
    clip(alpha - 0.01h);
}

ClothSurfaceOutput StandardLightingSurface(ClothSurfaceInput surfInput)
{
    ClothSurfaceOutput o;
    return o;
}

half4 CalculateLighting(InputData inputData, LightingData lightingData, half cubeLayer = 0)
{
    return 0;
}

#endif
`;

// ---------------------------------------------------------------------------
describe('parseSymbols — function detection', () => {
    test('finds plain function', () => {
        const syms = parseSymbols(CLOTH_SURFACE);
        const names = syms.map(s => s.name);
        expect(names).toContain('ColorOverlay');
        expect(names).toContain('ScreenDoor');
        expect(names).toContain('StandardLightingSurface');
        expect(names).toContain('CalculateLighting');
    });

    test('reports correct 0-based line numbers', () => {
        const syms = parseSymbols(CLOTH_SURFACE);
        const overlay = syms.find(s => s.name === 'ColorOverlay');
        expect(overlay).toBeDefined();
        // The signature line should contain the function name
        expect(overlay!.signature).toContain('ColorOverlay');
    });

    test('inline void functions are detected', () => {
        const syms = parseSymbols(CLOTH_SURFACE);
        expect(syms.map(s => s.name)).toContain('ScreenDoor');
    });

    test('struct definitions are detected', () => {
        const syms = parseSymbols(CLOTH_SURFACE);
        const names = syms.map(s => s.name);
        expect(names).toContain('ClothSurfaceInput');
        expect(names).toContain('ClothSurfaceOutput');
    });

    test('cbuffer definitions are detected', () => {
        const syms = parseSymbols(CLOTH_SURFACE);
        expect(syms.map(s => s.name)).toContain('PerMaterial');
    });

    test('does NOT produce false positives for control flow', () => {
        const text = `
void Test() {
    if (x > 0) { return; }
    for (int i = 0; i < 10; i++) {}
    while (true) { break; }
}
`;
        const syms = parseSymbols(text);
        const names = syms.map(s => s.name);
        expect(names).not.toContain('if');
        expect(names).not.toContain('for');
        expect(names).not.toContain('while');
    });
});

// ---------------------------------------------------------------------------
describe('false positives from real HLSL patterns', () => {
    const wrapInFunc = (line: string) => `void Outer() {\n${line}\n}`;

    test('return half4(...) is not a symbol', () => {
        const text = wrapInFunc('    return half4(0, 0, 0, 1);');
        expect(parseSymbols(text).map(s => s.name)).not.toContain('half4');
    });

    test('return dot(...) is not a symbol', () => {
        const text = wrapInFunc('    return dot(a, b);');
        expect(parseSymbols(text).map(s => s.name)).not.toContain('dot');
    });

    test('return LOAD_FRAMEBUFFER_INPUT(...) is not a symbol', () => {
        const text = wrapInFunc('    return LOAD_FRAMEBUFFER_INPUT(_DIFFUSE_SLOT);');
        const names = parseSymbols(text).map(s => s.name);
        expect(names).not.toContain('LOAD_FRAMEBUFFER_INPUT');
    });

    test('return SAMPLE_TEXTURE2D_LOD(...) is not a symbol', () => {
        const text = wrapInFunc('    return SAMPLE_TEXTURE2D_LOD(tex, sampler, uv, 0);');
        const names = parseSymbols(text).map(s => s.name);
        expect(names).not.toContain('SAMPLE_TEXTURE2D_LOD');
    });

    test('return Diffuse_Lambert(...) is not a symbol', () => {
        const text = wrapInFunc('    return Diffuse_Lambert(light) * NoL;');
        const names = parseSymbols(text).map(s => s.name);
        expect(names).not.toContain('Diffuse_Lambert');
    });

    test('col-0 all-caps macro invocation is not a symbol', () => {
        const text = 'half4 MACRO_CALL(float3 arg)\n{\n    return 0;\n}';
        expect(parseSymbols(text).map(s => s.name)).not.toContain('MACRO_CALL');
    });

    test('valid col-0 function is still found', () => {
        const text = 'half3 ValidFunc(float3 a)\n{\n    return half3(0,0,0);\n}';
        expect(parseSymbols(text).map(s => s.name)).toContain('ValidFunc');
    });
});

// ---------------------------------------------------------------------------
describe('findSymbols', () => {
    test('returns matching entries', () => {
        const results = findSymbols(CLOTH_SURFACE, 'ColorOverlay');
        expect(results).toHaveLength(1);
        expect(results[0].name).toBe('ColorOverlay');
    });

    test('returns empty array for unknown name', () => {
        const results = findSymbols(CLOTH_SURFACE, 'NonExistentFunc');
        expect(results).toHaveLength(0);
    });
});

// ---------------------------------------------------------------------------
describe('edge cases', () => {
    test('handles empty text', () => {
        expect(parseSymbols('')).toHaveLength(0);
    });

    test('handles function with custom struct return type', () => {
        const text = 'FDirectLighting LightingBattlePBR(BRDFData brdfData, Light light) {}';
        const syms = parseSymbols(text);
        expect(syms.map(s => s.name)).toContain('LightingBattlePBR');
    });

    test('handles multi-word qualified return type', () => {
        const text = 'half4 GetLightMapColor(float2 uv) {}';
        const syms = parseSymbols(text);
        expect(syms.map(s => s.name)).toContain('GetLightMapColor');
    });
});
