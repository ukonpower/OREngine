#include <module:common>
#include <part:vert_h>

uniform float uWave;

#include <module:noise_simplex>

void main( void ) {

	#include <part:vert_in>

	float n = noiseSimplex( vec4( outPos * 2.0, uTimeE * 0.5 ) );
	outPos += outNormal * n * uWave;

	#include <part:vert_out>

}
