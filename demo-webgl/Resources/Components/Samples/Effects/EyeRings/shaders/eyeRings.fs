#include <module:common>
#include <part:frag_h>

in vec3 vInstance;

void main( void ) {

	#include <part:frag_in>

	float emit = 10.0 - vInstance.z * 5.0;
	outColor.xyz = vec3( emit );
	outEmission += emit;
	// 面の法線。画面の右・上への位置の変化の外積なので常にカメラ側を向く。
	// frag_out が裏面で符号を反転するので、ここで同じ符号を掛けて打ち消す
	outNormal = normalize( cross( dFdx( vPos ), dFdy( vPos ) ) ) * ( gl_FrontFacing ? 1.0 : -1.0 );

	#include <part:frag_out>

}