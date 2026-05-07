#ifndef CHARACTER_CLOTH_SURFACE_INCLUDED
#define CHARACTER_CLOTH_SURFACE_INCLUDED

#include "Packages/com.unity.render-pipelines.papegame/ShaderLibrary/LightingLib.hlsl"
#include "../Core.hlsl"

struct ClothSurfaceInput
{
    float2 uv;
    half4 color;
};

struct ClothSurfaceOutput
{
    half3 albedo;
    half  alpha;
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
    o.albedo = surfInput.color.rgb;
    o.alpha  = surfInput.color.a;
    return o;
}

#endif
