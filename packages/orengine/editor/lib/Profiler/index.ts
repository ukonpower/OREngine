import * as MXP from 'maxpower';

import type { CPUFrameTime } from '../../../core/Engine';
import type { Editor } from '../Editor';

// 平均と最大（ms）
export type ProfileStat = { avg: number, max: number };

export type ProfilePass = ProfileStat & { name: string };

// 測ったフレームの統計。数値は ms。測る対象のビュー（シーンカメラのビュー。無ければ先頭のビューポート）の分と、
// ビューに依らない分（prepareScene の影・環境マップなど）を数え、ほかのビューは otherViews にまとめる
export type ProfileResult = {
	// 集めたフレームの数
	frames: { cpu: number, gpu: number };
	// 測る対象のビューの描画解像度
	resolution: [ number, number ] | null;
	// フレームの間隔（1フレームにかかった実際の時間）
	interval: ProfileStat;
	cpu: {
		total: ProfileStat;
		update: ProfileStat;
		matrix: ProfileStat;
		prepareRender: ProfileStat;
		prepareScene: ProfileStat;
		render: ProfileStat;
		otherViews: ProfileStat;
	};
	// GPU の時間を測れないとき（WebGPU で timestamp-query が無い、headless レンダラー）は null
	gpu: {
		total: ProfileStat;
		// 時間の長い順
		passes: ProfilePass[];
		otherViews: ProfileStat;
	} | null;
};

type CPUSample = { [ key in keyof ProfileResult[ 'cpu' ] ]: number };

type GPUSample = { total: number, otherViews: number, passes: Map<string, number> };

// 何フレーム分の統計を持つか
const DEFAULT_CAPACITY = 60;

const stat = ( values: number[] ): ProfileStat => {

	if ( values.length === 0 ) return { avg: 0, max: 0 };

	let sum = 0;
	let max = 0;

	for ( let i = 0; i < values.length; i ++ ) {

		sum += values[ i ];
		max = Math.max( max, values[ i ] );

	}

	return { avg: sum / values.length, max };

};

// 測る対象のビュー。シーンカメラで見ているビューポート、無ければ先頭のビューポート。ビューポートが無ければ null（全部のビューを数える）。
// Renderer パネルがパスの時間を出すときも同じビューを数える
export const profileTargetView = ( editor: Editor ): MXP.RenderViewContract | null => {

	const viewports = editor.viewports;
	const sceneView = viewports.find( v => v.view.camera === null );

	return ( sceneView || viewports[ 0 ] )?.view || null;

};

// エディタのフレームの CPU の時間とパスごとの GPU の時間を集め、直近のフレームの平均・最大を出す。
// Profiler パネルとシーン CLI の profile が使う
export class Profiler {

	private _editor: Editor;
	private _capacity: number;
	private _cpu: CPUSample[];
	private _gpu: GPUSample[];
	private _intervals: number[];
	private _lastFrameTime: number | null;
	private _listening: boolean;

	constructor( editor: Editor, capacity: number = DEFAULT_CAPACITY ) {

		this._editor = editor;
		this._capacity = capacity;
		this._cpu = [];
		this._gpu = [];
		this._intervals = [];
		this._lastFrameTime = null;
		this._listening = false;

		this._onCPUTime = this._onCPUTime.bind( this );
		this._onGPUTimes = this._onGPUTimes.bind( this );

	}

	public get targetView(): MXP.RenderViewContract | null {

		return profileTargetView( this._editor );

	}

	public start() {

		if ( this._listening ) return;

		this._listening = true;
		this._lastFrameTime = null;

		const engine = this._editor.engine;

		engine.renderer.profiling = ( engine.renderer.profiling || 0 ) + 1;
		engine.on( "cpuTime", this._onCPUTime );
		engine.renderer.on( "gpuTimes", this._onGPUTimes );

	}

	public stop() {

		if ( ! this._listening ) return;

		this._listening = false;

		const engine = this._editor.engine;

		engine.renderer.profiling = Math.max( 0, ( engine.renderer.profiling || 0 ) - 1 );
		engine.off( "cpuTime", this._onCPUTime );
		engine.renderer.off( "gpuTimes", this._onGPUTimes );

	}

	public clear() {

		this._cpu.length = 0;
		this._gpu.length = 0;
		this._intervals.length = 0;

	}

	public get frames() {

		return { cpu: this._cpu.length, gpu: this._gpu.length };

	}

	private _isTarget( view: MXP.RenderViewContract | null, target: MXP.RenderViewContract | null ) {

		return view === null || target === null || view === target;

	}

	private _push<T>( list: T[], sample: T ) {

		list.push( sample );

		if ( list.length > this._capacity ) list.shift();

	}

	private _onCPUTime( time: CPUFrameTime ) {

		const now = performance.now();

		if ( this._lastFrameTime !== null ) this._push( this._intervals, now - this._lastFrameTime );

		this._lastFrameTime = now;

		const target = this.targetView;

		let render = 0;
		let otherViews = 0;

		for ( let i = 0; i < time.render.length; i ++ ) {

			const r = time.render[ i ];

			if ( this._isTarget( r.view, target ) ) {

				render += r.ms;

			} else {

				otherViews += r.ms;

			}

		}

		this._push( this._cpu, {
			total: time.update + time.matrix + time.prepareRender + time.prepareScene + render,
			update: time.update,
			matrix: time.matrix,
			prepareRender: time.prepareRender,
			prepareScene: time.prepareScene,
			render,
			otherViews,
		} );

	}

	private _onGPUTimes( times: MXP.GPUPassTime[] ) {

		const target = this.targetView;
		const passes = new Map<string, number>();

		let total = 0;
		let otherViews = 0;

		for ( let i = 0; i < times.length; i ++ ) {

			const t = times[ i ];

			if ( this._isTarget( t.view, target ) ) {

				// 同じ名前のパス（環境マップの6面・透明のまとまりなど）はフレームの中で足す
				passes.set( t.name, ( passes.get( t.name ) || 0 ) + t.ms );
				total += t.ms;

			} else {

				otherViews += t.ms;

			}

		}

		this._push( this._gpu, { total, otherViews, passes } );

	}

	// 持っているフレームの統計
	public result(): ProfileResult {

		const cpu = this._cpu;
		const gpu = this._gpu;

		const cpuStat = ( key: keyof CPUSample ) => stat( cpu.map( s => s[ key ] ) );

		let gpuResult: ProfileResult[ 'gpu' ] = null;

		if ( gpu.length > 0 ) {

			const names = new Set<string>();

			gpu.forEach( s => s.passes.forEach( ( _, name ) => names.add( name ) ) );

			// そのフレームに無いパスは 0 として数え、1フレームあたりの時間にする
			const passes = [ ...names ].map( name => ( { name, ...stat( gpu.map( s => s.passes.get( name ) || 0 ) ) } ) );

			passes.sort( ( a, b ) => b.avg - a.avg );

			gpuResult = {
				total: stat( gpu.map( s => s.total ) ),
				passes,
				otherViews: stat( gpu.map( s => s.otherViews ) ),
			};

		}

		const target = this.targetView;
		const size = target && target.size || this._editor.engine.renderer.resolution;

		return {
			frames: this.frames,
			resolution: size ? [ size.x, size.y ] : null,
			interval: stat( this._intervals ),
			cpu: {
				total: cpuStat( 'total' ),
				update: cpuStat( 'update' ),
				matrix: cpuStat( 'matrix' ),
				prepareRender: cpuStat( 'prepareRender' ),
				prepareScene: cpuStat( 'prepareScene' ),
				render: cpuStat( 'render' ),
				otherViews: cpuStat( 'otherViews' ),
			},
			gpu: gpuResult,
		};

	}

	// 今から count フレームを測って統計を返す。初めの skip フレームは捨てる（GPU の結果は数フレーム遅れて届き、時刻を変えた直後は落ち着かないため）。
	// GPU の時間が届かないバックエンドでは、CPU が揃ってから waitGPUFrames フレーム待って gpu: null で返す。
	// timeoutMs のうちに揃わなければ（タブが裏にあってフレームが進まないなど）失敗にする
	public measure( count: number, opt: { skip?: number, waitGPUFrames?: number, timeoutMs?: number } = {} ): Promise<ProfileResult> {

		const skip = opt.skip ?? 5;
		const waitGPUFrames = opt.waitGPUFrames ?? 30;
		const timeoutMs = opt.timeoutMs ?? 30000;

		const engine = this._editor.engine;
		const capacity = this._capacity;
		const wasListening = this._listening;

		this._capacity = count;
		this.clear();
		this.start();

		let cpuSkipped = 0;
		let gpuSkipped = 0;
		let cpuOver = 0;

		return new Promise( ( resolve, reject ) => {

			const finish = () => {

				clearTimeout( timer );

				engine.off( "cpuTime", onCPU );
				engine.renderer.off( "gpuTimes", onGPU );

				this._capacity = capacity;

				if ( ! wasListening ) this.stop();

			};

			const check = () => {

				const cpuReady = this._cpu.length >= count;
				const gpuReady = this._gpu.length >= count;

				if ( ! cpuReady || ( ! gpuReady && cpuOver < waitGPUFrames ) ) return;

				const result = this.result();

				finish();
				resolve( result );

			};

			const onCPU = () => {

				if ( cpuSkipped < skip ) {

					cpuSkipped ++;
					this._cpu.length = 0;
					this._intervals.length = 0;

				}

				if ( this._cpu.length >= count ) cpuOver ++;

				check();

			};

			const onGPU = () => {

				if ( gpuSkipped < skip ) {

					gpuSkipped ++;
					this._gpu.length = 0;

				}

				check();

			};

			const timer = setTimeout( () => {

				finish();
				reject( new Error( `${timeoutMs}ms のうちに ${count} フレームを測れませんでした（CPU ${this._cpu.length} / GPU ${this._gpu.length} フレーム）。タブが裏にあるとフレームが進みません` ) );

			}, timeoutMs );

			// 集める側（_onCPUTime / _onGPUTimes）より後に呼ばれるよう、start の後で登録する
			engine.on( "cpuTime", onCPU );
			engine.renderer.on( "gpuTimes", onGPU );

		} );

	}

}
