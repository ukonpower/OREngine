import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

import { Engine } from '../../../../core/Engine';
import { findSceneCameraEntity } from '../../EditorCamera';
import { FrameDebugger } from '../../FrameDebugger';
import { countUserChanges } from '../ChangeTracker';
import { AgentCommandError, AgentCommandInput, requireArg } from '../Command';
import { entityPath, resolveEntity } from '../EntityQuery';

import type { AgentCommandContext, AgentCommandTable } from '../Command';
import type { AgentOptions } from '../Protocol';

const SHOT_USAGE = 'shot <out.png> [--camera <entity> | --from x,y,z --to x,y,z] [--time <秒> | --frame <フレーム>] [--frames <コマ数>] [--size <幅>x<高さ>] [--view <final|パス名>]';

// フレームは timeline/fps によらず「秒 × 60」で数える（Engine の frame.current = time.code * 60）
const FRAMES_PER_SECOND = 60;

// 読み戻す前に shot のビューを描く回数。作ったばかりのビューは履歴 RT（SSAO / lightShaft の temporal など）が
// 空なので、同じステップのまま何回か描いて定常状態に近づける。
// 仮の値: 何回で見た目が落ち着くかは実測していない。実走で確かめたら置き換える
const SHOT_RENDER_COUNT = 4;

// --time 指定時の1コマぶんの時間。step どうしの時刻の差と、各 step の timeDelta をこれで揃える
const SHOT_STEP_DELTA = 1 / 60;

// --view <パス名> の転写先。EditorDraw ごとに1つ作って使い回す（契約にターゲットを破棄する口が無いため）
const passTargets = new WeakMap<MXP.EditorDrawContract, MXP.EditorTarget>();

/*-------------------------------
	Options
-------------------------------*/

// "x,y,z" か "[x,y,z]" をベクトルにする
const parseVector = ( options: AgentOptions, name: string ) => {

	const raw = options[ name ];

	if ( typeof raw !== 'string' ) {

		throw new AgentCommandError( `--${name} には x,y,z を指定してください。使い方: ${SHOT_USAGE}` );

	}

	const unwrapped = raw.replace( /^\[(.*)\]$/, '$1' );
	const items = unwrapped.split( ',' );
	const values: number[] = [];

	for ( const item of items ) {

		const value = Number( item );

		if ( item.trim() === '' || ! Number.isFinite( value ) ) {

			throw new AgentCommandError( `--${name} は数値3つで指定してください: ${raw}` );

		}

		values.push( value );

	}

	if ( values.length !== 3 ) {

		throw new AgentCommandError( `--${name} は数値3つで指定してください: ${raw}` );

	}

	return new MTP.Vector( values[ 0 ], values[ 1 ], values[ 2 ] );

};

// --time（秒）か --frame（秒 × 60）。省略時はタブの現在時刻
const parseTime = ( ctx: AgentCommandContext, options: AgentOptions ) => {

	if ( options.frame !== undefined ) {

		if ( options.time !== undefined ) {

			throw new AgentCommandError( `--time と --frame は同時に指定できません。使い方: ${SHOT_USAGE}` );

		}

		const frame = Number( options.frame );

		if ( typeof options.frame !== 'string' || ! Number.isFinite( frame ) ) {

			throw new AgentCommandError( `--frame はフレーム番号（秒 × 60）の数値で指定してください: ${options.frame}` );

		}

		return frame / FRAMES_PER_SECOND;

	}

	const raw = options.time;

	if ( raw === undefined ) return ctx.engine.time.code;

	const time = Number( raw );

	if ( typeof raw !== 'string' || ! Number.isFinite( time ) ) {

		throw new AgentCommandError( `--time は秒の数値で指定してください: ${raw}` );

	}

	return time;

};

// --time の何コマ前から 1/60 秒ずつ進めて撮るか。省略時は 1（直前のコマで前フレームの姿勢だけを作る）
const parseFrames = ( options: AgentOptions ) => {

	const raw = options.frames;

	if ( raw === undefined ) return 1;

	if ( options.time === undefined && options.frame === undefined ) {

		throw new AgentCommandError( `--frames は --time か --frame と一緒に指定してください。使い方: ${SHOT_USAGE}` );

	}

	const frames = Number( raw );

	if ( typeof raw !== 'string' || ! Number.isInteger( frames ) || frames < 1 ) {

		throw new AgentCommandError( `--frames は 1 以上の整数で指定してください: ${raw}` );

	}

	return frames;

};

// "960x540" を描画解像度にする。省略時は null（renderer の解像度 = editor.json の resolution/* で描く）
const parseSize = ( options: AgentOptions ) => {

	const raw = options.size;

	if ( raw === undefined ) return null;

	let match: RegExpMatchArray | null = null;

	if ( typeof raw === 'string' ) {

		match = raw.match( /^(\d+)x(\d+)$/ );

	}

	if ( ! match ) {

		throw new AgentCommandError( `--size は <幅>x<高さ>（例: 960x540）で指定してください: ${raw}` );

	}

	const width = Number( match[ 1 ] );
	const height = Number( match[ 2 ] );

	if ( width < 1 || height < 1 ) {

		throw new AgentCommandError( `--size の幅と高さは 1 以上にしてください: ${raw}` );

	}

	return new MTP.Vector( width, height );

};

const parseViewName = ( options: AgentOptions ) => {

	const raw = options.view;

	if ( raw === undefined ) return 'final';

	if ( typeof raw !== 'string' ) {

		throw new AgentCommandError( `--view には final かパス名を指定してください。使い方: ${SHOT_USAGE}` );

	}

	return raw;

};

/*-------------------------------
	Camera
-------------------------------*/

type ShotCamera = {
	// null = シーンの displayOut カメラ（ビューの camera を空けておくとレンダラーがそれで描く）
	entity: MXP.Entity | null;
	// 応答に載せる、どのカメラで描いたか
	description: unknown;
	// --from / --to で作った一時カメラだけ持つ
	temporary: MXP.Camera | null;
	// shot の間だけ aspect を描画解像度に合わせるカメラ（--camera の、displayOut でも viewPort 付きでもないカメラだけ）
	fitAspect: MXP.Camera | null;
};

// displayOut のカメラは updateImpl が自分で解像度に合わせるので対象外。
// viewPort を持つカメラは、aspect で比率が決まらないので今の挙動のままにする
const findFitAspectCamera = ( entity: MXP.Entity ) => {

	const component = entity.getComponentsByTag<MXP.Camera>( 'camera' )[ 0 ];

	if ( component.displayOut ) return null;
	if ( component.viewPort ) return null;

	return component;

};

const resolveCamera = ( ctx: AgentCommandContext, options: AgentOptions ): ShotCamera => {

	const hasFromTo = options.from !== undefined || options.to !== undefined;

	if ( options.camera !== undefined && hasFromTo ) {

		throw new AgentCommandError( `--camera と --from / --to は同時に指定できません。使い方: ${SHOT_USAGE}` );

	}

	if ( options.camera !== undefined ) {

		if ( typeof options.camera !== 'string' ) {

			throw new AgentCommandError( `--camera にはエンティティを指定してください。使い方: ${SHOT_USAGE}` );

		}

		const entity = resolveEntity( ctx.engine, options.camera );

		if ( entity.getComponentsByTag<MXP.Camera>( 'camera' ).length === 0 ) {

			throw new AgentCommandError( `カメラのコンポーネントが付いていません: ${entityPath( entity )}` );

		}

		return { entity, description: entityPath( entity ), temporary: null, fitAspect: findFitAspectCamera( entity ) };

	}

	if ( hasFromTo ) {

		const from = parseVector( options, 'from' );
		const to = parseVector( options, 'to' );

		const direction = to.clone();
		direction.sub( from );

		if ( direction.length() === 0 ) {

			throw new AgentCommandError( '--from と --to が同じ位置です' );

		}

		// root の外に置くのでシーンには出ない（エディタカメラと同じ作り）
		const entity = ctx.engine.createEntity( { name: '__agentShotCamera' } );
		const camera = entity.addComponent( MXP.Camera );

		entity.position.copy( from );
		entity.lookAt( to );

		return {
			entity,
			description: { from: [ from.x, from.y, from.z ], to: [ to.x, to.y, to.z ] },
			temporary: camera,
			fitAspect: null,
		};

	}

	const sceneCamera = findSceneCameraEntity( ctx.engine.root );

	if ( ! sceneCamera ) {

		throw new AgentCommandError( 'シーンに displayOut のカメラがありません。--camera か --from / --to を指定してください' );

	}

	return { entity: null, description: entityPath( sceneCamera ), temporary: null, fitAspect: null };

};

// 一時カメラは root の外にあって step で更新されないので、エディタカメラと同じ手順で自前で回す
const updateTemporaryCamera = ( camera: MXP.Camera, event: MXP.EntityUpdateEvent ) => {

	const entity = camera.entity;

	camera.aspect = event.resolution.x / event.resolution.y;
	camera.needsUpdateProjectionMatrix = true;

	entity.update( event );
	entity.postUpdate( event );
	entity.updateMatrixRecursive();
	entity.prepareRender( event );

};

/*-------------------------------
	Step
-------------------------------*/

// 時刻 time の event で step する。Engine.update と同じく、時刻の uniform と毎フレーム更新のテクスチャを揃えてから進める。
// 実時間（uTimeE）・経過時間（uDeltaTime）も event の値から入れる。params で上書きしなければ直前の Engine.update と同じ値になる。
// シャドウ・envMap などのパスは prepareScene（step の中）で出るので、capture があれば step の間も拾う
const stepAt = ( engine: Engine, time: number, params: Partial<MXP.EntityUpdateEvent>, capture: PassCapture | null ) => {

	const event = engine.createEntityUpdateEvent( { ...params, timeCode: time, timeCodeFrame: time * 60, playing: false, forceDraw: true, offline: true } );
	const uniforms = engine.renderer.globalUniforms;

	uniforms.uTimePrev.value = uniforms.uTime.value;
	uniforms.uTime.value = time;
	uniforms.uTimeF.value = time % 1;
	uniforms.uTimeE.value = event.timeElapsed;
	uniforms.uTimeEF.value = event.timeElapsed % 1;
	uniforms.uDeltaTime.value = Math.min( event.timeDelta, 1 / 60 );

	const updateTextures = Engine.resources.updateEveryFrameTextures;

	for ( let i = 0; i < updateTextures.length; i ++ ) {

		updateTextures[ i ].render();

	}

	if ( capture ) {

		capture.during( () => engine.step( event ) );

	} else {

		engine.step( event );

	}

	return event;

};

/*-------------------------------
	Pass capture
-------------------------------*/

// 購読している間に出たパスを記録し、ラベルが name のものをターゲットへ写す。
// ラベルの付け方は FrameDebugger と同じ（同じラベルの2回目以降は "#n" を付ける）なので、デバッグ表示で見た名前をそのまま使える
class PassCapture {

	public labels: string[];
	public found: boolean;

	private _draw: MXP.EditorDrawContract;
	private _view: MXP.RenderViewContract;
	private _target: MXP.EditorTarget;
	private _name: string;
	private _counts: Map<string, number>;

	constructor( draw: MXP.EditorDrawContract, view: MXP.RenderViewContract, target: MXP.EditorTarget, name: string ) {

		this.labels = [];
		this.found = false;

		this._draw = draw;
		this._view = view;
		this._target = target;
		this._name = name;
		this._counts = new Map();

	}

	// fn の実行中だけパスを拾う
	public during( fn: () => void ) {

		const off = this._draw.onDrawPass( ( frame, label ) => this._push( frame, label ) );

		try {

			fn();

		} finally {

			off();

		}

	}

	private _push( frame: MXP.EditorFrame, label: string ) {

		const base = label || String( this.labels.length );
		const occurrence = this._counts.get( base ) || 0;
		this._counts.set( base, occurrence + 1 );

		let unique = base;

		if ( occurrence > 0 ) {

			unique = base + '#' + occurrence;

		}

		this.labels.push( unique );

		if ( ! this.found && unique === this._name ) {

			this._draw.blit( this._view, frame, this._target );
			this.found = true;

		}

	}

}

/*-------------------------------
	PNG
-------------------------------*/

// 下原点の RGBA8 を上下反転して PNG にし、base64 で返す。
// 画面へは不透明で出している（webgpu は alphaMode: 'opaque'）ので、見た目と揃えるため α は 255 にする
const encodePng = async ( pixels: Uint8Array, width: number, height: number ) => {

	const canvas = document.createElement( 'canvas' );
	canvas.width = width;
	canvas.height = height;

	const ctx = canvas.getContext( '2d' )!;
	const image = ctx.createImageData( width, height );
	const rowBytes = width * 4;

	for ( let y = 0; y < height; y ++ ) {

		const src = ( height - 1 - y ) * rowBytes;

		image.data.set( pixels.subarray( src, src + rowBytes ), y * rowBytes );

	}

	for ( let i = 3; i < image.data.length; i += 4 ) {

		image.data[ i ] = 255;

	}

	ctx.putImageData( image, 0, 0 );

	const blob = await new Promise<Blob | null>( ( resolve ) => canvas.toBlob( resolve, 'image/png' ) );

	if ( ! blob ) {

		throw new Error( 'PNG にエンコードできませんでした' );

	}

	const dataUrl = await new Promise<string>( ( resolve, reject ) => {

		const reader = new FileReader();
		reader.onload = () => resolve( reader.result as string );
		reader.onerror = () => reject( reader.error );
		reader.readAsDataURL( blob );

	} );

	return dataUrl.slice( dataUrl.indexOf( ',' ) + 1 );

};

/*-------------------------------
	shot
-------------------------------*/

// 指定したカメラ・時刻で shot 専用のビューに描き、PNG（base64）を返す。
// ユーザーのタブの再生時刻・再生状態・選択・エディタカメラには触れない。共有状態（エンティティの姿勢・uTime など）は
// 指定時刻で上書きするが、次の rAF の engine.update() がユーザーの時刻で計算し直す。
// 描画までは同期で済ませる。背景タブでは rAF が止まり setTimeout も絞られるので、それらを待つ作りにしない
const shot = async ( ctx: AgentCommandContext, input: AgentCommandInput ) => {

	// 出力先は CLI が書き出すのでここでは使わないが、描く前に指定漏れを返す
	requireArg( input, 0, SHOT_USAGE );

	const options = input.options;
	const engine = ctx.engine;
	const draw = ctx.editor.draw;

	const timeSpecified = options.time !== undefined || options.frame !== undefined;
	const time = parseTime( ctx, options );
	const frames = parseFrames( options );
	const size = parseSize( options );
	const viewName = parseViewName( options );
	const camera = resolveCamera( ctx, options );

	// 書き出しと同じ絵を撮る（書き出しだけに掛けるスーパーサンプリングも掛かる）
	const view = engine.createView( { offscreen: true, export: true } );
	view.camera = camera.entity;

	// renderer の解像度（ユーザーのタブの Screen・別ウィンドウが使う）は変えず、shot のビューだけをこの大きさで描く
	let resolution = engine.renderer.resolution;

	if ( size ) {

		view.size = size;
		resolution = size;

	}

	const width = Math.max( Math.floor( resolution.x ), 1 );
	const height = Math.max( Math.floor( resolution.y ), 1 );

	let readback: Promise<Uint8Array>;

	const fitCamera = camera.fitAspect;
	let originalAspect = 1;

	if ( fitCamera ) {

		originalAspect = fitCamera.aspect;

	}

	// 読み込み中のもの（後から作られるメッシュ等。MXP.addRenderWait で登録される）を待ってからコマを進める。
	// 待たずに進めると、後から現れるものが写らない（描く前の waitRenderReady だけでは、コマ送りの時点で居ない）
	await MXP.waitRenderReady();

	FrameDebugger.paused = true;

	try {

		// 射影行列は step の中の prepareRender で作り直される
		if ( fitCamera ) {

			fitCamera.aspect = resolution.x / resolution.y;
			fitCamera.needsUpdateProjectionMatrix = true;

		}

		let capture: PassCapture | null = null;

		if ( viewName !== 'final' ) {

			let target = passTargets.get( draw );

			if ( ! target ) {

				target = draw.createTarget();
				passTargets.set( draw, target );

			}

			capture = new PassCapture( draw, view, target, viewName );

		}

		let event: MXP.EntityUpdateEvent;

		if ( timeSpecified ) {

			// 実時間（timeElapsed → uTimeE）も時刻に揃える。ページを開いてからの時間で変わると、同じ時刻でも撮るたびに絵が変わるため
			const timedParams = ( stepTime: number ) => ( { resolution, timeDelta: SHOT_STEP_DELTA, timeElapsed: stepTime } );

			// step 冒頭の commitFrame で前フレームの行列が確定する。最初の step だとタブの今の時刻の姿勢との差が
			// 速度（モーションブラー）になるので、最初のコマは前フレームの姿勢を作るだけで描かない
			const startTime = time - frames * SHOT_STEP_DELTA;

			stepAt( engine, startTime, timedParams( startTime ), null );

			// 途中のコマも描いて、時間方向に積むパス（ssrTemporal・lightShaft 等）の履歴を溜める
			for ( let i = frames - 1; i > 0; i -- ) {

				const stepTime = time - i * SHOT_STEP_DELTA;
				const stepEvent = stepAt( engine, stepTime, timedParams( stepTime ), null );

				if ( camera.temporary ) {

					updateTemporaryCamera( camera.temporary, stepEvent );

				}

				engine.render( view );

			}

			event = stepAt( engine, time, timedParams( time ), capture );

		} else {

			// 直前のフレームがタブの今の時刻なので、1回で速度は正しい
			event = stepAt( engine, time, { resolution }, capture );

		}

		if ( camera.temporary ) {

			updateTemporaryCamera( camera.temporary, event );

		}

		// 動画の seek など、step 中に始まった準備が済んでから描く
		await MXP.waitRenderReady();

		for ( let i = 0; i < SHOT_RENDER_COUNT - 1; i ++ ) {

			engine.render( view );

		}

		if ( capture ) {

			capture.during( () => engine.render( view ) );

			if ( ! capture.found ) {

				throw new AgentCommandError( `--view に一致するパスがありません: ${viewName}（final かパスのラベルを指定してください）`, [ 'final', ...capture.labels ] );

			}

			readback = draw.readPixels( passTargets.get( draw )! );

		} else {

			engine.render( view );

			readback = draw.readView( view );

		}

	} catch ( e ) {

		view.dispose();

		throw e;

	} finally {

		FrameDebugger.paused = false;

		// 次のフレームで射影行列が元の aspect で作り直され、ユーザーのシーンに影響が残らない
		if ( fitCamera ) {

			fitCamera.aspect = originalAspect;
			fitCamera.needsUpdateProjectionMatrix = true;

		}

		if ( camera.temporary ) {

			camera.temporary.entity.dispose();

		}

	}

	let pixels: Uint8Array;

	try {

		pixels = await readback;

	} finally {

		view.dispose();

	}

	if ( pixels.length !== width * height * 4 ) {

		throw new AgentCommandError( `読み戻したサイズが描画解像度と一致しません（${pixels.length} bytes, ${width}x${height}）。撮影中に Screen の大きさが変わった可能性があります。再実行してください` );

	}

	return {
		png: await encodePng( pixels, width, height ),
		width,
		height,
		view: viewName,
		time,
		frame: time * FRAMES_PER_SECOND,
		camera: camera.description,
		// 撮った絵が急に変わったとき、本人が画面で値を動かしたせいかを見分けられるように
		userChanges: await countUserChanges( ctx ),
	};

};

/*-------------------------------
	views
-------------------------------*/

// shot の --view に渡せるパスのラベルの一覧。今の時刻でシーンカメラのビューを1回描き、その間に出たパスを集める
const views = ( ctx: AgentCommandContext ) => {

	const engine = ctx.engine;
	const draw = ctx.editor.draw;

	if ( ! findSceneCameraEntity( engine.root ) ) {

		throw new AgentCommandError( 'シーンに displayOut のカメラがありません' );

	}

	// 書き出しと同じ絵を撮る（書き出しだけに掛けるスーパーサンプリングも掛かる）
	const view = engine.createView( { offscreen: true, export: true } );

	let target = passTargets.get( draw );

	if ( ! target ) {

		target = draw.createTarget();
		passTargets.set( draw, target );

	}

	// どのラベルとも一致しない名前で拾い、写さずにラベルだけを集める
	const capture = new PassCapture( draw, view, target, '' );

	FrameDebugger.paused = true;

	try {

		stepAt( engine, engine.time.code, { resolution: engine.renderer.resolution }, capture );
		capture.during( () => engine.render( view ) );

	} finally {

		FrameDebugger.paused = false;
		view.dispose();

	}

	return [ 'final', ...capture.labels ];

};

/*-------------------------------
	frames
-------------------------------*/

const FRAMES_USAGE = 'frames <dir> --start <フレーム> --end <フレーム> [--step <コマ>] [--camera <entity> | --from x,y,z --to x,y,z] [--size <幅>x<高さ>] [--view <final|パス名>]';

// 一度に撮れるコマ数の上限。PNG を全部メモリに持って返すので、尺の長い範囲は分けて撮らせる
const MAX_SEQUENCE_FRAMES = 600;

// --size を省いたときの幅。並べて見比べる用途なので、60 コマ並べても1枚で読める大きさにする
const SEQUENCE_DEFAULT_WIDTH = 480;

const parseIntegerOption = ( options: AgentOptions, name: string, fallback: number | null ) => {

	const raw = options[ name ];

	if ( raw === undefined ) {

		if ( fallback === null ) throw new AgentCommandError( `--${name} がありません。使い方: ${FRAMES_USAGE}` );

		return fallback;

	}

	const value = Number( raw );

	if ( typeof raw !== 'string' || ! Number.isInteger( value ) ) {

		throw new AgentCommandError( `--${name} は整数で指定してください: ${raw}` );

	}

	return value;

};

// start から end までのフレームを 1/60 秒ずつ進めて描き、step コマおきに PNG にする（途中のコマも描くので、時間方向に積むパスも再生と同じになる）。
// 撮る前と各コマで MXP.waitRenderReady を待つ（後から読み込むメッシュ・動画の seek）。その間はタブの毎フレームの更新を止める
const frames = async ( ctx: AgentCommandContext, input: AgentCommandInput ) => {

	requireArg( input, 0, FRAMES_USAGE );

	const options = input.options;
	const engine = ctx.engine;
	const draw = ctx.editor.draw;

	const start = parseIntegerOption( options, 'start', null );
	const end = parseIntegerOption( options, 'end', null );
	const step = parseIntegerOption( options, 'step', 1 );

	if ( end < start || step < 1 ) {

		throw new AgentCommandError( `--end は --start 以上、--step は 1 以上にしてください: start ${start}, end ${end}, step ${step}` );

	}

	const count = Math.floor( ( end - start ) / step ) + 1;

	if ( count > MAX_SEQUENCE_FRAMES ) {

		throw new AgentCommandError( `撮るコマが多すぎます（${count} コマ。上限 ${MAX_SEQUENCE_FRAMES}）。--step を大きくするか範囲を分けてください` );

	}

	let size = parseSize( options );

	// 省略時は resolution/* の比率のまま幅 SEQUENCE_DEFAULT_WIDTH にする（全部を出力の解像度で返すと重い）
	if ( ! size ) {

		const base = engine.renderer.resolution;

		size = new MTP.Vector( SEQUENCE_DEFAULT_WIDTH, Math.max( 1, Math.round( SEQUENCE_DEFAULT_WIDTH * base.y / base.x ) ) );

	}

	const viewName = parseViewName( options );
	const camera = resolveCamera( ctx, options );

	const release = ctx.editor.holdUpdate();
	// 書き出しと同じ絵を撮る（書き出しだけに掛けるスーパーサンプリングも掛かる）
	const view = engine.createView( { offscreen: true, export: true } );
	view.camera = camera.entity;

	let resolution = engine.renderer.resolution;

	if ( size ) {

		view.size = size;
		resolution = size;

	}

	const width = Math.max( Math.floor( resolution.x ), 1 );
	const height = Math.max( Math.floor( resolution.y ), 1 );
	const fitCamera = camera.fitAspect;
	let originalAspect = 1;

	if ( fitCamera ) originalAspect = fitCamera.aspect;

	const shots: { frame: number; time: number; png: string }[] = [];

	FrameDebugger.paused = true;

	try {

		// 読み込み中のもの（後から作られるメッシュ等）を待ってからコマを進める
		await MXP.waitRenderReady();

		if ( fitCamera ) {

			fitCamera.aspect = resolution.x / resolution.y;
			fitCamera.needsUpdateProjectionMatrix = true;

		}

		let target: MXP.EditorTarget | null = null;

		if ( viewName !== 'final' ) {

			target = passTargets.get( draw ) ?? null;

			if ( ! target ) {

				target = draw.createTarget();
				passTargets.set( draw, target );

			}

		}

		const timedParams = ( stepTime: number ) => ( { resolution, timeDelta: SHOT_STEP_DELTA, timeElapsed: stepTime } );

		// 最初のコマの前フレームの姿勢を作るだけで描かない（shot と同じ。速度をモーションブラーに入れるため）
		const before = ( start - 1 ) / FRAMES_PER_SECOND;

		stepAt( engine, before, timedParams( before ), null );

		for ( let frame = start; frame <= end; frame ++ ) {

			const time = frame / FRAMES_PER_SECOND;
			const captured = ( frame - start ) % step === 0;

			let capture: PassCapture | null = null;

			if ( captured && target ) capture = new PassCapture( draw, view, target, viewName );

			const event = stepAt( engine, time, timedParams( time ), capture );

			if ( camera.temporary ) updateTemporaryCamera( camera.temporary, event );

			if ( ! captured ) {

				engine.render( view );
				continue;

			}

			await MXP.waitRenderReady();

			let pixels: Uint8Array;

			if ( capture && target ) {

				capture.during( () => engine.render( view ) );

				if ( ! capture.found ) {

					throw new AgentCommandError( `--view に一致するパスがありません: ${viewName}（一覧は views）`, [ 'final', ...capture.labels ] );

				}

				pixels = await draw.readPixels( target );

			} else {

				engine.render( view );
				pixels = await draw.readView( view );

			}

			if ( pixels.length !== width * height * 4 ) {

				throw new AgentCommandError( `読み戻したサイズが描画解像度と一致しません（${pixels.length} bytes, ${width}x${height}）。撮影中に Screen の大きさが変わった可能性があります。再実行してください` );

			}

			shots.push( { frame, time, png: await encodePng( pixels, width, height ) } );

		}

	} finally {

		FrameDebugger.paused = false;
		release();
		view.dispose();

		if ( fitCamera ) {

			fitCamera.aspect = originalAspect;
			fitCamera.needsUpdateProjectionMatrix = true;

		}

		if ( camera.temporary ) camera.temporary.entity.dispose();

	}

	return { width, height, view: viewName, camera: camera.description, frames: shots };

};

export const shotCommands: AgentCommandTable = {
	shot,
	views,
	frames,
};
