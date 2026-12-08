/*-------------------------------
	パスごとの GPU 時間の計測（DEV 用）

	包んだエンコーダーのパスごとに開始と終了の timestamp を書き、1フレーム分をまとめて読み戻して、
	パスのラベルごとの GPU 時間（ms）を返す。WebGPU の timestamp はパスの境目にしか書けないので、
	描画1回ごとではなくパス単位になる。生成は import.meta.env.DEV のガード内だけなので、player ビルドには残らない。
-------------------------------*/

export type PassTime = { name: string, duration: number };

// 1フレームで測るパスの上限。超えた分のパスは測らない
const MAX_PASSES = 512;

// 読み戻しを待っている間に次のフレームが来ることがあるので、読み出し用のバッファは何枚か回す
const MAX_READ_BUFFERS = 4;

const TIMESTAMP_BYTES = 8;

export class PassTimer {

	private _device: GPUDevice;
	private _querySet: GPUQuerySet;
	private _resolveBuffer: GPUBuffer;
	private _readBuffers: GPUBuffer[];
	private _readBufferCount: number;
	private _names: string[];
	private _onResult: ( times: PassTime[] ) => void;

	constructor( device: GPUDevice, onResult: ( times: PassTime[] ) => void ) {

		this._device = device;
		this._onResult = onResult;

		this._querySet = device.createQuerySet( { label: 'passTimer', type: 'timestamp', count: MAX_PASSES * 2 } );

		this._resolveBuffer = device.createBuffer( {
			label: 'passTimer/resolve',
			size: MAX_PASSES * 2 * TIMESTAMP_BYTES,
			usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
		} );

		this._readBuffers = [];
		this._readBufferCount = 0;
		this._names = [];

	}

	// エンコーダーの beginRenderPass / beginComputePass を、timestampWrites を足して呼ぶものに差し替える
	public wrap( encoder: GPUCommandEncoder ) {

		const beginRenderPass = encoder.beginRenderPass.bind( encoder );
		const beginComputePass = encoder.beginComputePass.bind( encoder );

		encoder.beginRenderPass = ( descriptor ) => beginRenderPass( { ...descriptor, timestampWrites: this._allocate( descriptor.label ) } );
		encoder.beginComputePass = ( descriptor ) => beginComputePass( { ...descriptor, timestampWrites: this._allocate( descriptor && descriptor.label ) } );

	}

	// パス1つ分の timestamp の書き込み先を割り当てる
	private _allocate( label: string | undefined ) {

		const index = this._names.length;

		if ( index >= MAX_PASSES ) return undefined;

		this._names.push( label || '_' );

		return { querySet: this._querySet, beginningOfPassWriteIndex: index * 2, endOfPassWriteIndex: index * 2 + 1 };

	}

	// 前のフレームに書いた timestamp を読み戻して通知する。次のフレームのパスを書く前に呼ぶ
	public flush() {

		const count = this._names.length;

		if ( count === 0 ) return;

		const names = this._names;

		this._names = [];

		let readBuffer = this._readBuffers.pop();

		if ( ! readBuffer ) {

			// 読み戻しが追いつかないフレームは捨てる
			if ( this._readBufferCount >= MAX_READ_BUFFERS ) return;

			this._readBufferCount ++;

			readBuffer = this._device.createBuffer( {
				label: 'passTimer/read',
				size: MAX_PASSES * 2 * TIMESTAMP_BYTES,
				usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
			} );

		}

		const buffer = readBuffer;
		const size = count * 2 * TIMESTAMP_BYTES;

		const encoder = this._device.createCommandEncoder( { label: 'passTimer' } );
		encoder.resolveQuerySet( this._querySet, 0, count * 2, this._resolveBuffer, 0 );
		encoder.copyBufferToBuffer( this._resolveBuffer, 0, buffer, 0, size );
		this._device.queue.submit( [ encoder.finish() ] );

		buffer.mapAsync( GPUMapMode.READ, 0, size ).then( () => {

			const timestamps = new BigUint64Array( buffer.getMappedRange( 0, size ) );

			// パスの開始は前のパスの終わりを待たずに打たれることがある（Apple の GPU では次のパスの頂点処理が先に始まる）ので、
			// 開始から終了までだと前のパスを待つ時間まで入り、パス同士で重なる。
			// 開始とそれまでのパスの終わりの遅い方から数え、パスが GPU の時間を伸ばした分だけにする。こうすると合計がフレームの GPU 時間になる
			// 同じラベルのパス（ビューごとの描画・開き直した forward など）は足し合わせる
			const durations = new Map<string, number>();

			let prevEnd = timestamps[ 0 ];

			for ( let i = 0; i < count; i ++ ) {

				const begin = timestamps[ i * 2 ];
				const end = timestamps[ i * 2 + 1 ];
				const start = begin > prevEnd ? begin : prevEnd;
				const duration = end > start ? Number( end - start ) / 1e6 : 0;

				if ( end > prevEnd ) prevEnd = end;

				durations.set( names[ i ], ( durations.get( names[ i ] ) || 0 ) + duration );

			}

			buffer.unmap();

			this._readBuffers.push( buffer );

			this._onResult( Array.from( durations, ( [ name, duration ] ) => ( { name, duration } ) ) );

		} ).catch( () => {

			this._readBufferCount --;

		} );

	}

}
