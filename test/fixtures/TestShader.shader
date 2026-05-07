Shader "Papegame/TestShader"
{
    Properties
    {
        _MainTex ("Main Texture", 2D) = "white" {}
        _Color   ("Color", Color) = (1,1,1,1)
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" }

        Pass
        {
            HLSLPROGRAM
            #pragma vertex   LightingVertex
            #pragma fragment LightingFragment

            #include "Packages/com.unity.render-pipelines.papegame/ShaderLibrary/Character/ClothSurface.hlsl"
            #include "../Core.hlsl"

            ENDHLSL
        }
    }
}
