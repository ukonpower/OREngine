// スーパーサンプリングの縮小。出力の SCALE 倍で描いた中間バッファを、出力の1画素につき SCALE × SCALE 画素から出力の大きさへ縮める。
// fsColor: 色の平均（画素より細かい物を、画素の中の面積で混ぜる）
// fsDepth: 深度の最も手前（エディタの重ね描きが、出力の大きさで深度テストするため）
// SCALE はパイプラインを作るときに override で渡す

override SCALE: i32 = 2;

@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var sourceDepth: texture_depth_2d;

@vertex
fn vsMain( @builtin(vertex_index) index: u32 ) -> @builtin(position) vec4f {

	let x = f32( ( index << 1u ) & 2u );
	let y = f32( index & 2u );

	return vec4f( x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0 );

}

@fragment
fn fsColor( @builtin(position) coord: vec4f ) -> @location(0) vec4f {

	let base = vec2i( coord.xy ) * SCALE;

	var sum = vec3f( 0.0 );

	for ( var y = 0; y < SCALE; y ++ ) {

		for ( var x = 0; x < SCALE; x ++ ) {

			sum += textureLoad( source, base + vec2i( x, y ), 0 ).xyz;

		}

	}

	return vec4f( sum / f32( SCALE * SCALE ), 1.0 );

}

@fragment
fn fsDepth( @builtin(position) coord: vec4f ) -> @builtin(frag_depth) f32 {

	let base = vec2i( coord.xy ) * SCALE;

	var depth = 1.0;

	for ( var y = 0; y < SCALE; y ++ ) {

		for ( var x = 0; x < SCALE; x ++ ) {

			depth = min( depth, textureLoad( sourceDepth, base + vec2i( x, y ), 0 ) );

		}

	}

	return depth;

}
