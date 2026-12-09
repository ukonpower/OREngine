// ビューの露出の倍率を 1x1 のバッファに書く。ブルームの抽出と colorCollection はここから読む。
// 倍率を CPU から各パスへ配らずにバッファへ置くのは、GPU で明るさを測って決める自動露出の値も同じ口で渡せるようにするため。
// 外から与えられる名前: pp.uExposure（2^EV）

@fragment
fn fsMain( input: FullscreenOutput ) -> @location(0) vec4f {

	return vec4f( pp.uExposure );

}
