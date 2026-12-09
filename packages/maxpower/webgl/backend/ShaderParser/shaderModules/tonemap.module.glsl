// toneMap( リニアの HDR ) は表示の値（sRGB）を返す。linearToSrgb を使うので module:common の後に include する。
// 式は TONEMAP_ACES / TONEMAP_AGX / TONEMAP_NEUTRAL のどれか1つの define で選ぶ（トーンマップがオンのときは TONEMAP も立てる。define は ToneMap の toneMapDefines が作る）。
// TONEMAP が無ければ linear→sRGB だけ。player は焼き込むシーンが選んだ式以外の分岐を落とす（ShaderBuilder の undefinedNames）

#ifdef TONEMAP_ACES

	//=================================================================================================
	//
	//  Baking Lab
	//  by MJP and David Neubelt
	//  http://mynameismjp.wordpress.com/
	//
	//  All code licensed under the MIT license
	//
	//=================================================================================================

	// The code in this file was originally written by Stephen Hill (@self_shadow), who deserves all
	// credit for coming up with this fit and implementing it. Buy him a beer next time you see him. :)

	// sRGB => XYZ => D65_2_D60 => AP1 => RRT_SAT
	const mat3 ACESInputMat = mat3(
		0.59719, 0.07600, 0.02840,
		0.35458, 0.90834, 0.13383,
		0.04823, 0.01566, 0.83777
	);

	// ODT_SAT => XYZ => D60_2_D65 => sRGB
	const mat3 ACESOutputMat = mat3(
		1.60475, -0.10208, -0.00327,
		-0.53108, 1.10813, -0.07276,
		-0.07367, -0.00605, 1.07602
	);

	vec3 toneMap( vec3 color ) {

		color = ACESInputMat * color;

		// RRT と ODT
		vec3 a = color * ( color + 0.0245786 ) - 0.000090537;
		vec3 b = color * ( 0.983729 * color + 0.4329510 ) + 0.238081;

		return linearToSrgb( clamp( ACESOutputMat * ( a / b ), 0.0, 1.0 ) );

	}

#endif

#ifdef TONEMAP_AGX

	// Blender の AgX を多項式で近似したもの（Benjamin Wrensch の Minimal AgX）。log2 で -12.47〜+4.03 EV の幅を 0〜1 に詰める
	const mat3 AgXInsetMat = mat3(
		0.842479062253094, 0.0423282422610123, 0.0423756549057051,
		0.0784335999999992, 0.878468636469772, 0.0784336,
		0.0792237451477643, 0.0791661274605434, 0.879142973793104
	);

	const mat3 AgXOutsetMat = mat3(
		1.19687900512017, -0.0528968517574562, -0.0529716355144438,
		-0.0980208811401368, 1.15190312990417, -0.0980434501171241,
		-0.0990297440797205, -0.0989611768448433, 1.15107367264116
	);

	vec3 toneMap( vec3 color ) {

		vec3 x = ( clamp( log2( max( AgXInsetMat * color, 1e-10 ) ), -12.47393, 4.026069 ) + 12.47393 ) / 16.5;
		vec3 x2 = x * x;
		vec3 x4 = x2 * x2;

		// 多項式の出力はガンマ 2.2 相当の表示の値なので、sRGB への変換はしない
		x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;

		return clamp( AgXOutsetMat * x, 0.0, 1.0 );

	}

#endif

#ifdef TONEMAP_NEUTRAL

	// Khronos PBR Neutral。0.76 までは色をそのまま出し、それより上だけを白へ寄せながら圧縮する
	vec3 toneMap( vec3 color ) {

		float x = min( color.r, min( color.g, color.b ) );
		color -= x < 0.08 ? x - 6.25 * x * x : 0.04;

		float peak = max( color.r, max( color.g, color.b ) );

		if ( peak >= 0.76 ) {

			// 1 - d² / ( peak + d - 0.76 )（d = 1 - 0.76）
			float newPeak = 1.0 - 0.0576 / ( peak - 0.52 );

			color = mix( color * newPeak / peak, vec3( newPeak ), 1.0 - 1.0 / ( 0.15 * ( peak - newPeak ) + 1.0 ) );

		}

		return linearToSrgb( color );

	}

#endif

#ifndef TONEMAP

	vec3 toneMap( vec3 color ) {

		return linearToSrgb( color );

	}

#endif
