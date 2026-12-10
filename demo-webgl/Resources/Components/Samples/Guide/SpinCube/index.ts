import * as MXP from 'maxpower';

// 1m 角の立方体を描き、タイムラインの時刻に合わせて Y 軸まわりに回す
export class SpinCube extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.CubeGeometry( { width: 1, height: 1, depth: 1 } );

		const material = new MXP.Material( {
			name: 'SpinCube',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ): void {

		this.entity.euler.y = event.timeCode;

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
