#include <module:common>
#include <part:frag_h>

uniform vec3 uColor;

void main( void ) {

	#include <part:frag_in>

	outColor.xyz = uColor;
	outRoughness = 0.3;

	#include <part:frag_out>

}
