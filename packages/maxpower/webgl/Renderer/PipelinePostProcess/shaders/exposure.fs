// ビューの露出の倍率を 1x1 のバッファに書く。ブルームの抽出と colorCollection はここから読む。
// 倍率を CPU から各パスへ配らずにバッファへ置くのは、GPU で明るさを測って決める自動露出の値も同じ口で渡せるようにするため
uniform float uExposure;

layout (location = 0) out vec4 outColor;

void main( void ) {

	outColor = vec4( uExposure );

}
