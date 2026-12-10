import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

import waveSphereFrag from './shaders/waveSphere.fs';
import waveSphereVert from './shaders/waveSphere.vs';

// 頂点シェーダーで表面を波打たせ、フラグメントシェーダーで色を付けた球
export class WaveSphere extends MXP.Component {

	private material: MXP.Material;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.SphereGeometry( { radius: 1, widthSegments: 128, heightSegments: 64 } );

		this.material = new MXP.Material( {
			name: 'WaveSphere',
			phase: [ 'shadowMap', 'deferred' ],
			vert: MXP.hotGet( 'waveSphereVert', waveSphereVert ),
			frag: MXP.hotGet( 'waveSphereFrag', waveSphereFrag ),
			uniforms: {
				uWave: { value: 0.1, type: '1f' },
				uColor: { value: new MTP.Vector( 0.2, 0.5, 1.0 ), type: '3fv' },
			},
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material: this.material } );

		this.field( 'wave', () => this.material.uniforms.uWave.value, ( v: number ) => this.material.uniforms.uWave.value = v, { step: 0.01, min: 0, max: 1 } );
		this.field( 'color', () => this.material.uniforms.uColor.value.getElm( 'vec3' ), ( v: number[] ) => this.material.uniforms.uColor.value.setFromArray( v ), { format: { type: 'color' } } );

		if ( import.meta.hot ) {

			import.meta.hot.accept( './shaders/waveSphere.vs', ( module ) => {

				if ( module ) {

					this.material.vert = MXP.hotUpdate( 'waveSphereVert', module.default );
					this.material.requestUpdate();

				}

			} );

			import.meta.hot.accept( './shaders/waveSphere.fs', ( module ) => {

				if ( module ) {

					this.material.frag = MXP.hotUpdate( 'waveSphereFrag', module.default );
					this.material.requestUpdate();

				}

			} );

		}

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
