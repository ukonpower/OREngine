// 自動露出の測光。前の段の 4x4 画素を平均して1画素に書く（1/4 ずつ3段で縮める）。
// 1段目（LUMINANCE）はシェーディングバッファの色から log2 輝度を取り、2段目以降はその値を平均する（log2 の平均 = 幾何平均）。
// シェーディングバッファは NEAREST なのでバイリニアに頼らず texelFetch で読む。
// 縮小後の大きさの丸めは PostProcessPass 任せ（webgl は切り捨て、webgpu は切り上げ）なので、読む座標は前の段の端に寄せる
uniform sampler2D uSrc;

layout (location = 0) out vec4 outColor;

void main( void ) {

	ivec2 base = ivec2( gl_FragCoord.xy ) * 4;
	ivec2 last = textureSize( uSrc, 0 ) - 1;
	float sum = 0.0;

	for ( int y = 0; y < 4; y ++ ) {

		for ( int x = 0; x < 4; x ++ ) {

			vec4 c = texelFetch( uSrc, min( base + ivec2( x, y ), last ), 0 );

#ifdef LUMINANCE
			sum += log2( max( dot( c.xyz, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 ) );
#else
			sum += c.x;
#endif

		}

	}

	outColor = vec4( sum / 16.0 );

}
