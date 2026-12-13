// ビューの露出の倍率を 1x1 のバッファに書く。ブルームの抽出と colorCollection はここから読む（.x）。
// 倍率を CPU から各パスへ配らずにバッファへ置くのは、GPU で明るさを測って決める自動露出の値も同じ口で渡せるようにするため。
// 自動露出は、縮小の最後の段（log2 輝度）の全画素の平均から目標の EV を決め、前のフレームの EV（履歴の .y）から寄せる（webgl 側の exposure.fs と同じ式）。
// 外から与えられる名前: pp.uExposure（2^EV。自動のときは補正）、
//   pp.uAutoExposure（x: 目標へ寄せる割合、y: EV の下限、z: EV の上限、w: 1 なら自動露出）、
//   uLuminanceTex（縮小の最後の段）、uExposureHistory（前フレームのこのパスの結果）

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
	let ev = mix( textureLoad( uExposureHistory, vec2i( 0 ), 0 ).y, targetEv, pp.uAutoExposure.x );

	return vec4f( exp2( ev ) * pp.uExposure, ev, 0.0, 0.0 );

}
