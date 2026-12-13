// ビューの露出の倍率を 1x1 のバッファに書く。ブルームの抽出と colorCollection はここから読む（.x）。
// 倍率を CPU から各パスへ配らずにバッファへ置くのは、GPU で明るさを測って決める自動露出の値も同じ口で渡せるようにするため。
// 自動露出（AUTO_EXPOSURE）は、縮小の最後の段（log2 輝度）の全画素の平均から目標の EV を決め、前のフレームの EV（履歴の .y）から寄せる
uniform float uExposure;

#ifdef AUTO_EXPOSURE
uniform sampler2D uLuminanceTex;
uniform sampler2D uExposureHistory;
// x: 目標へ寄せる割合（CPU が timeDelta と speed から決める。1 なら目標へ合わせる）、y: EV の下限、z: EV の上限
uniform vec3 uAutoExposure;
#endif

layout (location = 0) out vec4 outColor;

void main( void ) {

#ifdef AUTO_EXPOSURE

	ivec2 size = textureSize( uLuminanceTex, 0 );
	float sum = 0.0;

	for ( int y = 0; y < size.y; y ++ ) {

		for ( int x = 0; x < size.x; x ++ ) {

			sum += texelFetch( uLuminanceTex, ivec2( x, y ), 0 ).x;

		}

	}

	float targetEv = clamp( log2( 0.18 ) - sum / float( size.x * size.y ), uAutoExposure.y, uAutoExposure.z );
	float ev = mix( texelFetch( uExposureHistory, ivec2( 0 ), 0 ).y, targetEv, uAutoExposure.x );

	// 手動の EV（uExposure = 2^ev）は補正として掛ける
	outColor = vec4( exp2( ev ) * uExposure, ev, 0.0, 0.0 );

#else

	outColor = vec4( uExposure );

#endif

}
