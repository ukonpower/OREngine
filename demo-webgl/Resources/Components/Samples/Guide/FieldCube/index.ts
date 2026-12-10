import * as MXP from 'maxpower';

// 回る速さ・回す軸・弾ませるかをフィールドで変えられる立方体
export class FieldCube extends MXP.Component {

	private speed: number;
	private axis: string;
	private bounce: boolean;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.speed = 1;
		this.axis = 'y';
		this.bounce = false;

		this.field( 'speed', () => this.speed, ( v: number ) => this.speed = v, { step: 0.1, min: 0, max: 10 } );
		this.field( 'axis', () => this.axis, ( v: string ) => this.axis = v, { format: { type: 'select', list: [ 'x', 'y', 'z' ] } } );
		this.field( 'bounce', () => this.bounce, ( v: boolean ) => this.bounce = v );

		const geometry = new MXP.CubeGeometry( { width: 1, height: 1, depth: 1 } );

		const material = new MXP.Material( {
			name: 'FieldCube',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ): void {

		const angle = event.timeCode * this.speed;

		this.entity.euler.set(
			this.axis === 'x' ? angle : 0,
			this.axis === 'y' ? angle : 0,
			this.axis === 'z' ? angle : 0,
		);

		this.entity.position.y = 0.5 + ( this.bounce ? Math.abs( Math.sin( event.timeCode * 3.0 ) ) : 0 );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
