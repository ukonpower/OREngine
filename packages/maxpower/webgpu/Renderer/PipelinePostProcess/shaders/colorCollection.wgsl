// 露出を掛けてトーンマップし、非 sRGB のキャンバスへ出すため表示の値（sRGB）にする。式は webgl の tonemap.module.glsl と同じ。
// 外から与えられる名前: uExposureTex（1x1 の露出の倍率）、pp.uToneMapType（0 = トーンマップなし、1 = aces、2 = agx、3 = neutral。TONE_MAP_TYPES の順）。
// WGSL は minify されず define も無いので、式は3つとも入れて uniform で選ぶ

fn linearToSrgb( c: vec3f ) -> vec3f {

	return select( pow( c, vec3f( 1.0 / 2.4 ) ) * 1.055 - 0.055, c * 12.92, c < vec3f( 0.0031308 ) );

}

// ACES のフィット（Stephen Hill）
const ACES_INPUT = mat3x3f(
	0.59719, 0.07600, 0.02840,
	0.35458, 0.90834, 0.13383,
	0.04823, 0.01566, 0.83777
);

const ACES_OUTPUT = mat3x3f(
	1.60475, - 0.10208, - 0.00327,
	- 0.53108, 1.10813, - 0.07276,
	- 0.07367, - 0.00605, 1.07602
);

fn toneMapAces( color: vec3f ) -> vec3f {

	let c = ACES_INPUT * color;

	// RRT と ODT
	let a = c * ( c + 0.0245786 ) - 0.000090537;
	let b = c * ( 0.983729 * c + 0.4329510 ) + 0.238081;

	return linearToSrgb( clamp( ACES_OUTPUT * ( a / b ), vec3f( 0.0 ), vec3f( 1.0 ) ) );

}

// Blender の AgX を多項式で近似したもの（Benjamin Wrensch の Minimal AgX）。log2 で -12.47〜+4.03 EV の幅を 0〜1 に詰める
const AGX_INSET = mat3x3f(
	0.842479062253094, 0.0423282422610123, 0.0423756549057051,
	0.0784335999999992, 0.878468636469772, 0.0784336,
	0.0792237451477643, 0.0791661274605434, 0.879142973793104
);

const AGX_OUTSET = mat3x3f(
	1.19687900512017, - 0.0528968517574562, - 0.0529716355144438,
	- 0.0980208811401368, 1.15190312990417, - 0.0980434501171241,
	- 0.0990297440797205, - 0.0989611768448433, 1.15107367264116
);

fn toneMapAgx( color: vec3f ) -> vec3f {

	let x = ( clamp( log2( max( AGX_INSET * color, vec3f( 1e-10 ) ) ), vec3f( - 12.47393 ), vec3f( 4.026069 ) ) + 12.47393 ) / 16.5;
	let x2 = x * x;
	let x4 = x2 * x2;

	// 多項式の出力はガンマ 2.2 相当の表示の値なので、sRGB への変換はしない
	let y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;

	return clamp( AGX_OUTSET * y, vec3f( 0.0 ), vec3f( 1.0 ) );

}

// Khronos PBR Neutral。0.76 までは色をそのまま出し、それより上だけを白へ寄せながら圧縮する
fn toneMapNeutral( color: vec3f ) -> vec3f {

	let x = min( color.r, min( color.g, color.b ) );
	var c = color - select( 0.04, x - 6.25 * x * x, x < 0.08 );

	let peak = max( c.r, max( c.g, c.b ) );

	if ( peak >= 0.76 ) {

		// 1 - d² / ( peak + d - 0.76 )（d = 1 - 0.76）
		let newPeak = 1.0 - 0.0576 / ( peak - 0.52 );

		c = mix( c * newPeak / peak, vec3f( newPeak ), 1.0 - 1.0 / ( 0.15 * ( peak - newPeak ) + 1.0 ) );

	}

	return linearToSrgb( c );

}

@fragment
fn fsMain( input: FullscreenOutput ) -> @location(0) vec4f {

	let color = textureSampleLevel( uBackBuffer0, ppSampler, input.uv, 0.0 ).xyz * textureLoad( uExposureTex, vec2i( 0 ), 0 ).x;

	var mapped = linearToSrgb( color );

	if ( pp.uToneMapType == 1.0 ) {

		mapped = toneMapAces( color );

	} else if ( pp.uToneMapType == 2.0 ) {

		mapped = toneMapAgx( color );

	} else if ( pp.uToneMapType == 3.0 ) {

		mapped = toneMapNeutral( color );

	}

	return vec4f( mapped, 1.0 );

}
