// ビューの露出の倍率を 1x1 のバッファに書く。ブルームの抽出と colorCollection はここから読む（.x）。
// 倍率を CPU から各パスへ配らずにバッファへ置くのは、GPU で明るさを測って決める自動露出の値も同じ口で渡せるようにするため。
// 自動露出は、縮小の最後の段（log2 輝度）の全画素の平均から目標の EV を決め、前のフレームの EV（履歴の .y）から寄せる（webgl 側の exposure.fs と同じ式）。
// 寄せ方は UE の Eye Adaptation と同じく、目標から遠いうちは EV/秒 の一定の速さで線形に、TRANSITION 以内に入ったら傾きをつないで指数で近づける。
// 外から与えられる名前: pp.uExposure（2^EV。自動のときは補正）、
//   pp.uAutoExposure（x: 前に描いてからの時間（秒。負なら目標へ合わせる）、y: EV の下限、z: EV の上限、w: 1 なら自動露出）、
//   pp.uAutoExposureSpeed（x: 露出を下げる（画面が明るくなった）とき、y: 上げるときの速さ。EV/秒）、
//   uLuminanceTex（縮小の最後の段）、uExposureHistory（前フレームのこのパスの結果）

// 線形から指数へ切り替える、目標との差（EV。UE の r.EyeAdaptation.ExponentialTransitionDistance の既定値）
const TRANSITION = 1.5;

@fragment
fn fsMain( input: FullscreenOutput ) -> @location(0) vec4f {

	if ( pp.uAutoExposure.w == 0.0 ) {

		return vec4f( pp.uExposure );

	}

	let size = vec2i( textureDimensions( uLuminanceTex ) );
	var sum = 0.0;

	for ( var y = 0; y < size.y; y ++ ) {

		for ( var x = 0; x < size.x; x ++ ) {

			sum += textureLoad( uLuminanceTex, vec2i( x, y ), 0 ).x;

		}

	}

	let targetEv = clamp( log2( 0.18 ) - sum / f32( size.x * size.y ), pp.uAutoExposure.y, pp.uAutoExposure.z );
	let diff = targetEv - textureLoad( uExposureHistory, vec2i( 0 ), 0 ).y;
	let dist = abs( diff );
	let speed = select( pp.uAutoExposureSpeed.y, pp.uAutoExposureSpeed.x, diff < 0.0 );
	let time = pp.uAutoExposure.x;

	// 線形に進んだ残りと、指数で寄せた残りの大きい方（TRANSITION の内側では指数の方が大きくなる）
	let remain = select( max( dist - speed * time, min( dist, TRANSITION ) * exp( - speed / TRANSITION * time ) ), 0.0, time < 0.0 );
	let ev = targetEv - sign( diff ) * remain;

	return vec4f( exp2( ev ) * pp.uExposure, ev, 0.0, 0.0 );

}
