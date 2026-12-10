import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

import { ComponentResolver, OREngineDataEntity, OREngineProjectData, OREngineProjectFrame, ProjectSerializer } from '../ProjectSerializer';
import { Resources } from '../Resources';

export interface SceneTime {
	current: number;
	engine: number;
	delta: number;
	code: number;
}

export interface FramePlay {
	current: number
	playing: boolean,
}

// 1フレーム分の CPU の時間（DEV のプロファイラー用。ms）。render はビューごと。
// Engine は DEV のとき、次のフレームの step の頭で "cpuTime" イベント（引数は CPUFrameTime）で出す
export type CPUFrameTime = {
	update: number;
	matrix: number;
	prepareRender: number;
	prepareScene: number;
	render: { view: MXP.RenderViewContract, ms: number }[];
};

type CPUStage = 'update' | 'matrix' | 'prepareRender' | 'prepareScene';

// from からの経過を cpu の stage に入れ、今の時刻を返す（DEV のプロファイラー用）。時計は GPU を待った分を除いたもの
const lapCPUTime = ( cpu: CPUFrameTime, stage: CPUStage, from: number ) => {

	const now = MXP.cpuClock();

	cpu[ stage ] = now - from;

	return now;

};

// scene.json に timeline が無いときの値。init でもここへ戻る
const DEFAULT_FRAME_SETTING: OREngineProjectFrame = {
	duration: 600,
	fps: 30,
};

// scene.json に resolution が無いときの出力の解像度。init でもここへ戻る
const DEFAULT_RESOLUTION_WIDTH = 1920;
const DEFAULT_RESOLUTION_HEIGHT = 1080;

export class Engine extends MXP.Serializable implements MXP.EngineContract<MXP.Renderer> {

	public static resources: Resources;
	public name: string;
	// キーフレームアニメーションのカーブの表。編集は表ごと差し替える（Animation コンポーネントが差し替わりを見て作り直す）
	public curves: MXP.CurveTable;

	private _renderer: MXP.Renderer;
	private _root: MXP.Entity;
	private _time: SceneTime;
	private _frame: FramePlay;
	private _frameSetting: OREngineProjectFrame;
	// シーンの出力の解像度（resolution/*）。setSize は書き出し等で一時的に別の大きさにすることがあるので、renderer の解像度とは別に持つ
	private _resolution: MTP.Vector;
	private _disposed: boolean;
	private _frameEvent: MXP.EntityUpdateEvent | null;
	// 今のフレームの CPU の時間。DEV のときだけ持つ
	private _cpuTime?: CPUFrameTime;

	constructor( createRenderer: ( engine: MXP.EngineContract ) => MXP.Renderer ) {

		super();

		this.name = "OREngine";
		this._disposed = false;

		/*-------------------------------
			Renderer
		-------------------------------*/

		this._renderer = createRenderer( this );

		this._renderer.globalUniforms = {
			uTime: { value: 0, type: "1f" },
			uTimeF: { value: 0, type: "1f" },
			uTimeE: { value: 0, type: "1f" },
			uTimeEF: { value: 0, type: "1f" },
			uTimePrev: { value: 0, type: "1f" },
			uDeltaTime: { value: 0, type: "1f" },
			uResolution: { value: new MTP.Vector(), type: "2fv" },
			uAspectRatio: { value: 1.0, type: "1f" },
		};

		/*-------------------------------
			Project
		-------------------------------*/

		// time

		this._time = {
			current: new Date().getTime(),
			engine: 0,
			delta: 0,
			code: 0,
		};

		// frame

		this._frameSetting = { ...DEFAULT_FRAME_SETTING };

		// resolution

		this._resolution = new MTP.Vector( DEFAULT_RESOLUTION_WIDTH, DEFAULT_RESOLUTION_HEIGHT );
		this.setSize( this._resolution );

		this._frame = {
			current: 0,
			playing: false
		};

		this.seek( 0 );
		this._frameEvent = null;

		// curves

		this.curves = {};

		// root

		this._root = this.createEntity( { name: "root" } );
		this._root.initiator = "god";

		this.field( "name", () => this.name, v => this.name = v );

		this.field( "scene", () => ProjectSerializer.serializeEntity( this._root, this._createComponentResolver() ) as unknown as MXP.SerializeFieldValue, ( v: MXP.SerializeFieldValue ) => {

			ProjectSerializer.deserializeEntity( v as unknown as OREngineDataEntity, this._root, this._createComponentResolver(), this );

		} );

		this.field( "renderer",
			() => this._renderer.serialize( { mode: "export" } ),
			( v ) => this._renderer.deserialize( v )
		);

		const resolution = this.fieldDir( "resolution" );
		resolution.field( "width", () => this._resolution.x, ( v ) => {

			this._resolution.x = v;
			this.setSize( this._resolution );

		}, { step: 1, int: true, min: 1 } );
		resolution.field( "height", () => this._resolution.y, ( v ) => {

			this._resolution.y = v;
			this.setSize( this._resolution );

		}, { step: 1, int: true, min: 1 } );

		const tl = this.fieldDir( "timeline" );
		tl.field( "duration", () => this._frameSetting.duration, ( v ) => this._frameSetting.duration = v );
		tl.field( "fps", () => this._frameSetting.fps, ( v ) => this._frameSetting.fps = v );

		this.field( "curves", () => this.curves, ( v: MXP.CurveTable ) => this.curves = v );

		/*-------------------------------
			Register
		-------------------------------*/

	}

	/*-------------------------------
		Entity Factory
	-------------------------------*/

	public createEntity( params?: Omit<MXP.EntityParams, 'engine'> ): MXP.Entity {

		return new MXP.Entity( { engine: this, ...params } );

	}

	/*-------------------------------
		Getters
	-------------------------------*/

	public get canvas() {

		return this._renderer.canvas;

	}

	public get renderer() {

		return this._renderer;

	}

	public get root() {

		return this._root;

	}

	public get frame() {

		return this._frame;

	}

	public get time() {

		return this._time;

	}

	public get frameSetting() {

		return this._frameSetting;

	}

	// シーンの出力の解像度。変えるときは resolution/* のフィールドを書く
	public get resolution() {

		return this._resolution;

	}

	public get disposed() {

		return this._disposed;

	}

	/*-------------------------------
		View
	-------------------------------*/

	// 描画する視点を作る。どの view をいつ描くかは呼び出し側が render( view ) で決め、
	// 使い終わった view の dispose も作った側の責任
	public createView( opt?: MXP.RenderViewOptions ) {

		return this._renderer.createView( opt );

	}

	/*-------------------------------
		ComponentResolver
	-------------------------------*/

	private _createComponentResolver(): ComponentResolver {

		return {
			resolve: ( name ) => Engine.resources.getComponent( name ),
			getName: ( c ) => Engine.resources.getComponentName( c )
		};

	}

	/*-------------------------------
		Init Engine
	-------------------------------*/

	// 生成直後の状態へ戻す。load はこの上に scene.json を重ねるので、
	// JSON に無い項目はここで決まる既定値になる
	public init() {

		this._root.disposeRecursive();

		this._root.position.set( 0, 0, 0 );
		this._root.euler.set( 0, 0, 0 );
		this._root.scale.set( 1, 1, 1 );

		this.name = "New Project";

		this._renderer.reset();

		Object.assign( this._frameSetting, DEFAULT_FRAME_SETTING );

		this._resolution.set( DEFAULT_RESOLUTION_WIDTH, DEFAULT_RESOLUTION_HEIGHT );
		this.setSize( this._resolution );

		this.curves = {};

		this.stop();
		this.seek( 0 );

	}

	/*-------------------------------
		Load Project
	-------------------------------*/

	public async load( project: OREngineProjectData ) {

		this.init();

		this.deserialize( project as unknown as MXP.SerializeField );

		this.emit( "update/graph" );
		this.emit( "loaded" );

	}

	/*-------------------------------
		Update
	-------------------------------*/

	public update( param?: Partial<MXP.EntityUpdateEvent> ) {

		const newTime = new Date().getTime();
		this._time.delta = ( newTime - this._time.current ) / 1000;
		this._time.current = newTime;
		this._time.engine += this._time.delta;
		this._time.code += this._time.delta * ( this._frame.playing ? 1 : 0 );
		this._frame.current = this._time.code * 60;

		const event = this.createEntityUpdateEvent( { forceDraw: param?.forceDraw } );

		this._renderer.globalUniforms.uTimePrev.value = this._renderer.globalUniforms.uTime.value;
		this._renderer.globalUniforms.uTime.value = this._time.code;
		this._renderer.globalUniforms.uTimeF.value = this._time.code % 1;
		this._renderer.globalUniforms.uTimeE.value = this._time.engine;
		this._renderer.globalUniforms.uTimeEF.value = this._time.engine % 1;
		// タブ復帰などの巨大なdeltaでシミュレーションが暴発しないよう上限を切る
		this._renderer.globalUniforms.uDeltaTime.value = Math.min( this._time.delta, 1 / 60 );

		const updateTextures = Engine.resources.updateEveryFrameTextures;

		for ( let i = 0; i < updateTextures.length; i ++ ) {

			updateTextures[ i ].render();

		}

		this.step( event );

		if ( this._frame.playing ) {

			this.emit( "update/frame/play", [ this._frame ] );

		}

		return this._time.delta;

	}

	// シーンを1フレーム進めて描ける状態にする。
	// 前フレームの行列確定（commitFrame）は render の後でなければならないので、
	// 描画の後始末としてではなく次フレームの冒頭で行う。これで呼び出し側は
	// update → render( view ) の2手順で済む。
	// _time / _frame には触れないので、再生状態を変えずに任意の時刻の event で呼べる（エディタの shot が使う）
	public step( event: MXP.EntityUpdateEvent ) {

		let cpu: CPUFrameTime | null = null;
		let t = 0;

		if ( import.meta.env.DEV ) {

			if ( this._cpuTime ) this.emit( "cpuTime", [ this._cpuTime ] );

			cpu = this._cpuTime = { update: 0, matrix: 0, prepareRender: 0, prepareScene: 0, render: [] };
			t = MXP.cpuClock();

		}

		this._root.commitFrame( event );

		this._root.update( event );
		this._root.postUpdate( event );

		if ( cpu ) t = lapCPUTime( cpu, "update", t );

		this._root.updateMatrixRecursive();

		if ( cpu ) t = lapCPUTime( cpu, "matrix", t );

		this._root.prepareRender( event );

		if ( cpu ) t = lapCPUTime( cpu, "prepareRender", t );

		this._renderer.prepareScene( this._root, event );

		if ( cpu ) lapCPUTime( cpu, "prepareScene", t );

		this._frameEvent = event;

	}

	/*-------------------------------
		Render
	-------------------------------*/

	// view の視点で直近の update の状態を描く。出力先は view の作り方で決まる（省略時は canvas）
	public render( view: MXP.RenderViewContract ) {

		if ( ! this._frameEvent ) return;

		if ( import.meta.env.DEV && this._cpuTime ) {

			const t = MXP.cpuClock();

			this._renderer.render( view, this._frameEvent );

			this._cpuTime.render.push( { view, ms: MXP.cpuClock() - t } );

			return;

		}

		this._renderer.render( view, this._frameEvent );

	}

	/*-------------------------------
		CreateEntityUpdateEvent
	-------------------------------*/

	public createEntityUpdateEvent( overrideParams?: Partial<MXP.EntityUpdateEvent> ): MXP.EntityUpdateEvent {

		const defaultEvent: MXP.EntityUpdateEvent = {
			playing: this._frame.playing,
			timeElapsed: this._time.engine,
			timeDelta: this._time.delta,
			timeCode: this._time.code,
			timeCodeFrame: this._frame.current,
			resolution: this.renderer.resolution,
			renderer: this.renderer,
			forceDraw: false,
		};

		if ( overrideParams ) {

			return { ...defaultEvent, ...overrideParams };

		}

		return defaultEvent;

	}

	/*-------------------------------
		SetSize
	-------------------------------*/

	public setSize( resolution: MTP.Vector ) {

		this._renderer.resize( resolution );
		this._renderer.canvas.width = resolution.x;
		this._renderer.canvas.height = resolution.y;

		const uRes = this._renderer.globalUniforms.uResolution.value as MTP.Vector;
		uRes.copy( resolution );
		this._renderer.globalUniforms.uAspectRatio.value = resolution.x / Math.max( resolution.y, 1 );

	}

	/*-------------------------------
		Playback
	-------------------------------*/

	public play() {

		this._frame.playing = true;

		this._time.current = new Date().getTime();

	}

	public stop() {

		this._frame.playing = false;

	}

	public seek( frame: number ) {

		this._time.code = frame / 60;
		this._frame.current = frame;

		this.emit( "update/frame/play", [ this._frame ] );

	}

	/*-------------------------------
		UpdateOffline
	-------------------------------*/

	public updateOffline( frame: number, fps: number ) {

		const timeCode = frame / fps;
		const delta = 1 / fps;

		this._time.delta = delta;
		this._time.current = new Date().getTime();
		this._time.engine += delta;
		this._time.code = timeCode;
		this._frame.current = timeCode * 60;
		this._frame.playing = true;

		const event = this.createEntityUpdateEvent( { forceDraw: true, offline: true } );

		this._renderer.globalUniforms.uTimePrev.value = this._renderer.globalUniforms.uTime.value;
		this._renderer.globalUniforms.uTime.value = this._time.code;
		this._renderer.globalUniforms.uTimeF.value = this._time.code % 1;
		this._renderer.globalUniforms.uTimeE.value = this._time.engine;
		this._renderer.globalUniforms.uTimeEF.value = this._time.engine % 1;

		const updateTextures = Engine.resources.updateEveryFrameTextures;

		for ( let i = 0; i < updateTextures.length; i ++ ) {

			updateTextures[ i ].render();

		}

		this.step( event );

	}

	/*-------------------------------
		CompileShaders
	-------------------------------*/

	public compileShaders( view: MXP.RenderViewContract, onProgress?: ( loaded: number, total: number ) => void ) {

		const event = this.createEntityUpdateEvent( { forceDraw: true } );

		return this.renderer.compileShaders( this._root, view, event, onProgress );

	}

	/*-------------------------------
		Dispose
	-------------------------------*/

	public dispose() {

		this._disposed = true;
		this._root.disposeRecursive();

	}

}

// 初期化演算子を使うとterserに消されるのでこっちで初期化
Engine.resources = new Resources();
