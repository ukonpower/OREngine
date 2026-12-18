// 軽量レンダラー（LiteRenderer）でライト・影・環境光・トーンマップまで自分で済ませるシェーダーが、frag_h と module:common の後に入れる。
// frag_h は module:common より前に置く（lite_out が呼ぶ viewDirection の引数を、minify が uniform の直接参照に置き換えることがあるため）。
// main の終わりの frag_out の直前に lite_out を入れる。入れていないシェーダーは、軽量レンダラーでは outColor をそのまま出す
#ifdef IS_FORWARD_LIT

	#include <module:light>
	#include <module:tonemap>

	// 空と地面の色（LiteRenderer が sky/intensity を掛けて渡す）
	uniform vec3 uLiteSkyColor;
	uniform vec3 uLiteGroundColor;
	// トーンマップの前に掛ける露出の倍率（2^EV）。トーンマップの式は LiteRenderer が define で選ぶ。
	// 軽量レンダラーは HDR のバッファを持たず明るさを測れないので、露出は手動の値だけを uniform で受ける
	uniform float uLiteExposure;

	// くぼみの暗がり。1 で暗がりなし、0 で真っ暗。SSAO が無いので、シェーダーが自分で計算した値を lite_out の前に入れる
	float outOcclusion = 1.0;

	#include <module:pmrem>

	// LiteRenderer に渡された環境マップ。ふつうのレンダラーが焼くものと同じ PMREM アトラスだが、
	// 1 枚の画像から読むので、8bit に収まるよう平方根で詰めた値が入っている
	uniform sampler2D uLiteEnvMap;
	// 詰めるときに割った明るさの上限に、sky/intensity を掛けたもの。0 なら環境マップを使わず、空の 2 色で塗る
	uniform float uLiteEnvScale;

	// dir の向きから届く環境光。blur（0〜1）はそのまま粗さとして、ぼかしの段を選ぶのに使う。
	// 環境マップの有無を define で分けると、渡したときに全部のシェーダーがコンパイルし直しになるので、uniform で分ける
	vec3 liteEnvLight( vec3 dir, float blur ) {

		if ( uLiteEnvScale > 0.0 ) {

			vec3 packed = getPmrem( uLiteEnvMap, dir, blur );

			return packed * packed * uLiteEnvScale;

		}

		// 空の色の決め方は defaultSky.fs と同じ（地面の色から、空の色の 2 倍へ）。
		// 環境マップをぼかして引く代わりに、blur（0〜1）が大きいほど上下の差を縮める。
		// 1 のときの 2/3 は、高さに比例して変わる空を半球で受けたときの明るさに当たる
		float t = clamp( dir.y * mix( 1.0, 2.0 / 3.0, blur ) * 0.5 + 0.5, 0.0, 1.0 );

		return mix( uLiteGroundColor, uLiteSkyColor * 2.0, t );

	}

#endif
