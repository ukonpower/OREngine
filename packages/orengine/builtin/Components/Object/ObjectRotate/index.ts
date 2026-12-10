import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

export class ObjectRotate extends MXP.Component {

	private speed: number;

	private rotQuaternion: MTP.Quaternion;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.speed = 1;

		this.rotQuaternion = new MTP.Quaternion();

		this.field( "speed", () => this.speed, ( v: number ) => this.speed = v, { step: 0.1 } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ): void {

		this.rotQuaternion.setFromEuler( new MTP.Euler( 0, - 0.4 * event.timeDelta * this.speed, 0 ) );

		this.entity.quaternion.multiply( this.rotQuaternion );

	}


}
