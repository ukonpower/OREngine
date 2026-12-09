#include <module:common>

uniform sampler2D uBackBuffer0;
uniform sampler2D uExposureTex;

in vec2 vUv;

layout (location = 0) out vec4 outColor;

#include <module:tonemap>

void main( void ) {

	vec3 col = texture( uBackBuffer0, vUv ).xyz * texelFetch( uExposureTex, ivec2( 0 ), 0 ).x;

	// WebGL には sRGB の drawingBuffer が無いので、表示の値（sRGB）へはここで変換する（toneMap が変換まで済ませる）
	outColor = vec4( toneMap( col ), 1.0 );

}
