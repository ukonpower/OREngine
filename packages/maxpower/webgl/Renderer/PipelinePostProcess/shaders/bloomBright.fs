uniform sampler2D uShadingTexture;
uniform sampler2D uExposureTex;
uniform float uThreshold;
uniform float uBrightness;

in vec2 vUv;

layout (location = 0) out vec4 outColor;

void main( void ) {

	// しきい値は露出を掛けた後の明るさと比べる（露出で画面が明るくなれば、光る範囲もそれに従う）。
	// 抜いた光は露出を掛ける前の単位に戻す（合成でシーンに足した後、colorCollection がもう一度露出を掛けるため）
	float exposure = texelFetch( uExposureTex, ivec2( 0 ), 0 ).x;
	vec3 c = texture( uShadingTexture, vUv ).xyz * exposure;

	outColor = vec4( max( c - uThreshold, vec3( 0.0 ) ) * uBrightness / exposure, 1.0 );

}
