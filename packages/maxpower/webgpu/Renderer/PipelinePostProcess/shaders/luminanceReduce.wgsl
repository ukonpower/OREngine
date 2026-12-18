// 自動露出の測光。前の段の 4x4 画素を平均して1画素に書く（1/4 ずつ3段で縮める。webgl 側の luminanceReduce.fs と同じ）。
// 1段目（pp.uLuminance = 1）はシーンの色から log2 輝度を取り、2段目以降はその値を平均する（log2 の平均 = 幾何平均）。
// PostProcessPass は縮小後の大きさを切り上げるので、読む座標は前の段の端に寄せる（寄せないと範囲の外を読む）。
// 外から与えられる名前: uSrc（前の段。1段目はシーンの HDR）、pp.uLuminance

@fragment
fn fsMain( input: FullscreenOutput ) -> @location(0) vec4f {

	let base = vec2i( input.position.xy ) * 4;
	let last = vec2i( textureDimensions( uSrc ) ) - 1;
	var sum = 0.0;

	for ( var y = 0; y < 4; y ++ ) {

		for ( var x = 0; x < 4; x ++ ) {

			let c = textureLoad( uSrc, min( base + vec2i( x, y ), last ), 0 );

			if ( pp.uLuminance == 1.0 ) {

				sum += log2( max( dot( c.xyz, vec3f( 0.2126, 0.7152, 0.0722 ) ), 1e-4 ) );

			} else {

				sum += c.x;

			}

		}

	}

	return vec4f( sum / 16.0 );

}
