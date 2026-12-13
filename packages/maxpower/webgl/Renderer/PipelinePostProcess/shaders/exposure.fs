// ビューの露出の倍率を 1x1 のバッファに書く。ブルームの抽出と colorCollection はここから読む（.x）。
// 倍率を CPU から各パスへ配らずにバッファへ置くのは、GPU で明るさを測って決める自動露出の値も同じ口で渡せるようにするため。
// 自動露出（AUTO_EXPOSURE）は、縮小の最後の段（log2 輝度）の全画素の平均から目標の EV を決め、前のフレームの EV（履歴の .y）から寄せる。
// 寄せ方は UE の Eye Adaptation と同じく、目標から遠いうちは EV/秒 の一定の速さで線形に、TRANSITION 以内に入ったら傾きをつないで指数で近づける
// （差に比例して詰める指数だけだと、大きく明るさが変わったときに一気に動く）
uniform float uExposure;

#ifdef AUTO_EXPOSURE
uniform sampler2D uLuminanceTex;
uniform sampler2D uExposureHistory;
// x: 前に描いてからの時間（秒。負なら目標へ合わせる）、y: EV の下限、z: EV の上限
uniform vec3 uAutoExposure;
// 露出を下げる（画面が明るくなった）ときと上げる（暗くなった）ときの速さ（EV/秒）
uniform vec2 uAutoExposureSpeed;

// 線形から指数へ切り替える、目標との差（EV。UE の r.EyeAdaptation.ExponentialTransitionDistance の既定値）
#define TRANSITION 1.5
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
	float diff = targetEv - texelFetch( uExposureHistory, ivec2( 0 ), 0 ).y;
	float dist = abs( diff );
	float speed = diff < 0.0 ? uAutoExposureSpeed.x : uAutoExposureSpeed.y;
	float time = uAutoExposure.x;

	// 線形に進んだ残りと、指数で寄せた残りの大きい方（TRANSITION の内側では指数の方が大きくなる）
	float remain = time < 0.0 ? 0.0 : max( dist - speed * time, min( dist, TRANSITION ) * exp( - speed / TRANSITION * time ) );
	float ev = targetEv - sign( diff ) * remain;

	// 手動の EV（uExposure = 2^ev）は補正として掛ける
	outColor = vec4( exp2( ev ) * uExposure, ev, 0.0, 0.0 );

#else

	outColor = vec4( uExposure );

#endif

}
