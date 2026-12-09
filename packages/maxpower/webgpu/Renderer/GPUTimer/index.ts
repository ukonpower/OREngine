import type { GPUPassTime } from '../../../core/Contracts/RendererContract';
import type { RenderViewContract } from '../../../core/Contracts/RenderViewContract';

// 1フレームで測れるパスの数。超えたパスは測らない
const MAX_PASSES = 128;

// 読み戻しを待つ間も次のフレームを測れるよう、記録先を何枚か回す。全部が読み戻し中のフレームは測らない
const SLOT_COUNT = 4;

// 1フレーム分の記録先
type Slot = {
	querySet: GPUQuerySet;
	resolveBuffer: GPUBuffer;
	readBuffer: GPUBuffer;
	passes: { name: string, view: RenderViewContract | null }[];
	// resolveQuerySet で書き出し済みのパスの数
	resolved: number;
	busy: boolean;
};

// パスごとの GPU の時間を timestamp-query で測る（DEV のプロファイラー用）。
// Renderer が DEV で timestamp-query を使えるときだけ作るので、player には入らない
export class GPUTimer {

	private _device: GPUDevice;
	private _slots: Slot[];
	private _slot: Slot | null;
	private _onFrame: ( times: GPUPassTime[] ) => void;

	constructor( device: GPUDevice, onFrame: ( times: GPUPassTime[] ) => void ) {

		this._device = device;
		this._onFrame = onFrame;
		this._slot = null;
		this._slots = [];

		for ( let i = 0; i < SLOT_COUNT; i ++ ) {

			this._slots.push( {
				querySet: device.createQuerySet( { label: 'gpuTimer', type: 'timestamp', count: MAX_PASSES * 2 } ),
				resolveBuffer: device.createBuffer( { label: 'gpuTimer/resolve', size: MAX_PASSES * 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC } ),
				readBuffer: device.createBuffer( { label: 'gpuTimer/read', size: MAX_PASSES * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST } ),
				passes: [],
				resolved: 0,
				busy: false,
			} );

		}

	}

	// 前のフレームの記録を読み戻しに回し、enabled なら新しいフレームの記録を始める。prepareScene の頭で1回呼ぶ
	public beginFrame( enabled: boolean ) {

		this._finishFrame();

		const slot = enabled && this._slots.find( s => ! s.busy ) || null;

		if ( slot ) {

			slot.passes.length = 0;
			slot.resolved = 0;

		}

		this._slot = slot;

	}

	// encoder の beginRenderPass / beginComputePass を包み、そこで始まるパスに timestampWrites を付ける。
	// 名前はパスの label。view はそのパスを描いたビュー（ビューに依らないパスは null）
	public wrap( encoder: GPUCommandEncoder, view: RenderViewContract | null ) {

		const slot = this._slot;

		if ( ! slot ) return;

		const writes = ( label: string | undefined ): GPURenderPassTimestampWrites | undefined => {

			if ( slot !== this._slot || slot.passes.length >= MAX_PASSES ) return undefined;

			const index = slot.passes.length;

			slot.passes.push( { name: label || '_', view } );

			return { querySet: slot.querySet, beginningOfPassWriteIndex: index * 2, endOfPassWriteIndex: index * 2 + 1 };

		};

		const beginRenderPass = encoder.beginRenderPass.bind( encoder );
		const beginComputePass = encoder.beginComputePass.bind( encoder );

		encoder.beginRenderPass = ( descriptor ) => beginRenderPass( { ...descriptor, timestampWrites: writes( descriptor.label ) } );
		encoder.beginComputePass = ( descriptor ) => beginComputePass( { ...descriptor, timestampWrites: writes( descriptor && descriptor.label ) } );

	}

	// encoder を finish する前に呼ぶ。書き出し先のオフセットは 256 の倍数でなければならないので、
	// 一部ずつではなく、フレームの頭からここまでのパスを毎回まとめて書き出す（前の encoder の分は submit 済みで書き込まれている）
	public resolve( encoder: GPUCommandEncoder ) {

		const slot = this._slot;

		if ( ! slot || slot.resolved === slot.passes.length ) return;

		encoder.resolveQuerySet( slot.querySet, 0, slot.passes.length * 2, slot.resolveBuffer, 0 );

		slot.resolved = slot.passes.length;

	}

	// 記録したフレームを読み戻し、届いたら onFrame に渡す
	private _finishFrame() {

		const slot = this._slot;

		this._slot = null;

		// 書き出し漏れのあるフレームは値が揃わないので捨てる
		if ( ! slot || slot.passes.length === 0 || slot.resolved < slot.passes.length ) return;

		const size = slot.passes.length * 16;
		const passes = slot.passes.slice();
		const encoder = this._device.createCommandEncoder();

		encoder.copyBufferToBuffer( slot.resolveBuffer, 0, slot.readBuffer, 0, size );

		this._device.queue.submit( [ encoder.finish() ] );

		slot.busy = true;

		slot.readBuffer.mapAsync( GPUMapMode.READ, 0, size ).then( () => {

			const stamps = new BigUint64Array( slot.readBuffer.getMappedRange( 0, size ) );

			// タイル型の GPU（Apple など）は続くパスを重ねて走らせるので、パスの「終わり − 始まり」には前のパスと重なった時間が入り、足すとフレームより長くなる。
			// パスの時間は、前のパスまでの終わりより後にそのパスが進めた分（終わり − max( 始まり, それまでの終わり )）にする。
			// 合計はフレームの GPU の実際の長さ（待ちの間を除く）になる。終わりが始まりより前に来ることもある（値の大小は保証されない）ので 0 で止める
			let prevEnd = 0n;

			const times = passes.map( ( pass, i ) => {

				const begin = stamps[ i * 2 ];
				const end = stamps[ i * 2 + 1 ];
				const start = begin > prevEnd ? begin : prevEnd;
				const ms = end > start ? Number( end - start ) / 1e6 : 0;

				if ( end > prevEnd ) prevEnd = end;

				return { name: pass.name, view: pass.view, ms };

			} );

			slot.readBuffer.unmap();
			slot.busy = false;

			this._onFrame( times );

		} ).catch( () => {

			slot.busy = false;

		} );

	}

}
