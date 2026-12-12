import * as BSP from 'basepower';
import * as MTP from 'mathpower';

import { SCENE_FORMAT } from '../backend/Bindings';
import { onShaderReload, requestShaderReload } from '../backend/HotReload';
import { Material } from '../Material';

import { EditorPass } from './EditorPass';
import copyWgsl from './shaders/copy.wgsl';
import flatWgsl from './shaders/flat.wgsl';
import gridWgsl from './shaders/grid.wgsl';
import maskWgsl from './shaders/mask.wgsl';
import outlineWgsl from './shaders/outline.wgsl';

import type { EditorDrawContract, EditorFrame, EditorRect, EditorRecipe, EditorRenderEntitiesParam, EditorTarget } from '../../core/Contracts/EditorDrawContract';
import type { EngineContract } from '../../core/Contracts/EngineContract';
import type { MaterialContract } from '../../core/Contracts/MaterialContract';
import type { RenderViewContract } from '../../core/Contracts/RenderViewContract';
import type { Renderer } from '../Renderer';
import type { RenderView } from '../Renderer/RenderView';

// HMRで差し替わるシェーダーソース。playerでは初期値のまま使われる
let hotCopyWgsl = copyWgsl;
let hotOutlineWgsl = outlineWgsl;

if ( import.meta.hot ) {

	import.meta.hot.accept( './shaders/copy.wgsl', ( m ) => {

		if ( m ) hotCopyWgsl = m.default;

		requestShaderReload();

	} );

	import.meta.hot.accept( './shaders/outline.wgsl', ( m ) => {

		if ( m ) hotOutlineWgsl = m.default;

		requestShaderReload();

	} );

}

/*-------------------------------
	エディタ描画のWebGPU実装

	重ね描きの流れは webgl 側と同じで、ビューの最終出力（outputView）へ
	gizmo / wireframe / outline を描き足し、present で出し直す。

	中間ターゲットはすべてシーンと同じ rgba16float に揃えている。
	エディタ用マテリアルのパイプラインを書式ごとに増やさずに済み、
	blit の転写元と転写先の書式も常に一致するため。
-------------------------------*/

const TARGET_USAGE = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC;

class GPUEditorFrame implements EditorFrame {

	public readonly isEditorFrame = true;
	public view: GPUTextureView;
	public width: number;
	public height: number;

	constructor( view: GPUTextureView, width: number, height: number ) {

		this.view = view;
		this.width = width;
		this.height = height;

	}

}

// 描画先ターゲット。解像度追従のものは、使うビューの大きさに合わせて実体を切り替える
class GPUEditorTarget extends GPUEditorFrame implements EditorTarget {

	public readonly isEditorTarget = true;
	public texture: GPUTexture | null;
	// sizeを指定せず作られたターゲットは解像度に追従する
	public readonly autoResize: boolean;

	// サイズ別の実体（キーは "幅x高さ"）。Screen パネルごとに解像度が違うと同じターゲットを
	// パネル間で交互に使うので、毎回作り直さずに済むよう作り置きして切り替える
	private _entries: Map<string, { texture: GPUTexture, view: GPUTextureView }>;

	constructor( autoResize: boolean ) {

		super( null as unknown as GPUTextureView, 0, 0 );

		this.texture = null;
		this.autoResize = autoResize;
		this._entries = new Map();

	}

	// 指定サイズの実体を使う。無ければ作る
	public setSize( device: GPUDevice, width: number, height: number ) {

		const w = Math.max( Math.floor( width ), 1 );
		const h = Math.max( Math.floor( height ), 1 );

		if ( this.texture && this.width === w && this.height === h ) return;

		const key = `${w}x${h}`;
		let entry = this._entries.get( key );

		if ( ! entry ) {

			const texture = device.createTexture( {
				label: 'editorTarget',
				size: [ w, h ],
				format: SCENE_FORMAT,
				usage: TARGET_USAGE,
			} );

			entry = { texture, view: texture.createView() };
			this._entries.set( key, entry );

		}

		this.texture = entry.texture;
		this.view = entry.view;
		this.width = w;
		this.height = h;

	}

	// 作り置きを捨てて、指定サイズの実体だけにする（解像度の設定が変わって古いサイズが要らなくなったとき）
	public reset( device: GPUDevice, width: number, height: number ) {

		this._entries.forEach( ( entry ) => entry.texture.destroy() );
		this._entries.clear();
		this.texture = null;

		this.setSize( device, width, height );

	}

}

class GPUEditorRecipe implements EditorRecipe {

	public readonly isEditorRecipe = true;
	public readonly mask: GPUEditorTarget;
	public readonly uniforms: BSP.Uniforms;

	constructor( mask: GPUEditorTarget, color: number[] ) {

		this.mask = mask;
		this.uniforms = {
			uResolution: { value: new MTP.Vector(), type: '2fv' },
			uOutlineColor: { value: new MTP.Vector( color[ 0 ], color[ 1 ], color[ 2 ] ), type: '3fv' },
		};

	}

}

export class WebGPUEditorDraw implements EditorDrawContract {

	private _renderer: Renderer;

	private _targets: GPUEditorTarget[];

	// uiバッファは読み書きを同時にできないため、フルスクリーンパスはここを経由して戻す
	private _fullscreenTarget: GPUEditorTarget;

	private _copyPass: EditorPass | null;
	private _outlinePass: EditorPass | null;

	// 出力先 canvas ごとの configure 済みコンテキスト
	private _canvasContexts: WeakMap<HTMLCanvasElement, GPUCanvasContext>;

	// readView の転写先。使われるまで作らない
	private _viewTarget: GPUEditorTarget | null;

	constructor( renderer: Renderer ) {

		this._renderer = renderer;
		this._targets = [];
		this._fullscreenTarget = new GPUEditorTarget( true );
		this._copyPass = null;
		this._outlinePass = null;
		this._canvasContexts = new WeakMap();
		this._viewTarget = null;

		if ( import.meta.hot ) {

			// パスを捨てておけば、次に使われるときに差し替え済みのソースで作り直される
			onShaderReload( () => {

				this._copyPass?.dispose();
				this._outlinePass?.dispose();
				this._copyPass = null;
				this._outlinePass = null;

			} );

		}

	}

	// deviceはレンダラーの初期化が終わるまで存在しないので、最初に触ったときに組み立てる
	private _ready() {

		const device = this._renderer.device;

		if ( ! device ) return null;

		if ( ! this._copyPass ) {

			this._copyPass = new EditorPass( device, {
				name: 'editor/copy',
				wgsl: hotCopyWgsl,
				inputCount: 1,
				format: SCENE_FORMAT,
			} );

			this._outlinePass = new EditorPass( device, {
				name: 'editor/outline',
				wgsl: hotOutlineWgsl,
				inputCount: 2,
				format: SCENE_FORMAT,
				uniforms: {
					uResolution: { value: new MTP.Vector(), type: '2fv' },
					uOutlineColor: { value: new MTP.Vector(), type: '3fv' },
				},
			} );

			// device待ちの間に作られたターゲットにここで実体を持たせる
			const resolution = this._renderer.resolution;

			this._fullscreenTarget.reset( device, resolution.x, resolution.y );

			for ( let i = 0; i < this._targets.length; i ++ ) {

				const target = this._targets[ i ];

				if ( ! target.texture ) target.reset( device, resolution.x, resolution.y );

			}

		}

		return device;

	}

	// 解像度追従のターゲットを、描画先ビューの中間バッファの大きさに合わせる（シーン深度を借りて描くため）
	private _fitToView( device: GPUDevice, target: GPUEditorTarget, view: RenderView ) {

		if ( ! target.autoResize ) return;

		target.setSize( device, view.targets.width, view.targets.height );

	}

	// 解像度追従のターゲットを、描画先ビューの出力の大きさに合わせる（パスの絵を写して見る・読み戻すため）。
	// スーパーサンプリング中だけ中間バッファと大きさが違う
	private _fitToOutput( device: GPUDevice, target: GPUEditorTarget, view: RenderView ) {

		if ( ! target.autoResize ) return;

		target.setSize( device, view.targets.outputWidth, view.targets.outputHeight );

	}

	/*-------------------------------
		Draw
	-------------------------------*/

	public renderEntities( opt: EditorRenderEntitiesParam ) {

		const device = this._ready();

		if ( ! device ) return;

		const view = opt.view as RenderView;
		const target = opt.target as GPUEditorTarget | null;

		if ( target ) this._fitToView( device, target, view );

		const colorView = target ? target.view : view.outputView;

		if ( ! colorView ) return;

		this._renderer.renderEditorEntities( {
			view,
			entities: opt.entities,
			colorView,
			format: SCENE_FORMAT,
			// uiへの重ね描きと、シーン深度を借りるターゲットだけ深度テストする。uiは出力の大きさなので、出力の大きさの深度を使う
			depthView: target === null ? view.targets.presentDepthView : opt.useSceneDepth ? view.targets.depthView : null,
			// uiバッファへはシーンの上に重ねるためクリアせず、自前ターゲットは毎回クリアする
			clear: target !== null,
			material: ( opt.materialOverride as Material | undefined ) || null,
			depthCompare: opt.depthCompare || 'less',
		} );

	}

	public renderFullscreen( renderView: RenderViewContract, recipe: EditorRecipe, target: EditorTarget | null ) {

		const device = this._ready();

		if ( ! device || ! this._outlinePass || ! this._copyPass ) return;

		const r = recipe as GPUEditorRecipe;
		const dst = target as GPUEditorTarget | null;
		const renderViewGPU = renderView as RenderView;

		if ( dst ) this._fitToView( device, dst, renderViewGPU );

		this._fitToView( device, r.mask, renderViewGPU );

		const view = dst ? dst.view : renderViewGPU.outputView;
		const width = dst ? dst.width : renderViewGPU.targets.outputWidth;
		const height = dst ? dst.height : renderViewGPU.targets.outputHeight;

		// 経由バッファは描画先と同じ大きさにする（copy パスは全面に引き伸ばして戻すため）
		this._fullscreenTarget.setSize( device, width, height );

		if ( ! view || ! r.mask.view || ! this._fullscreenTarget.view ) return;

		( r.uniforms.uResolution.value as MTP.Vector ).set( width, height );

		// 読み書きが同じテクスチャにならないよう、経由バッファへ描いてから戻す
		this._outlinePass.render( this._fullscreenTarget.view, [ view, r.mask.view ], { uniforms: r.uniforms, clear: true } );
		this._copyPass.render( view, [ this._fullscreenTarget.view ], { clear: true } );

	}

	public blit( renderView: RenderViewContract, src: EditorFrame, dst: EditorTarget | null, dstRect?: EditorRect ) {

		const device = this._ready();

		if ( ! device || ! this._copyPass ) return;

		const s = src as GPUEditorFrame;
		const target = dst as GPUEditorTarget | null;
		const renderViewGPU = renderView as RenderView;

		if ( target ) this._fitToOutput( device, target, renderViewGPU );

		const view = target ? target.view : renderViewGPU.outputView;

		if ( ! view || ! s.view ) return;

		let rect = dstRect;

		// WebGPUのsetViewportは範囲外を許さないため、GLのviewportと同じ寛容さになるよう
		// ターゲット内へ収め、空になった転写はスキップする
		if ( rect ) {

			const w = target ? target.width : renderViewGPU.targets.outputWidth;
			const h = target ? target.height : renderViewGPU.targets.outputHeight;
			const x = Math.min( Math.max( rect.x, 0 ), w );
			const y = Math.min( Math.max( rect.y, 0 ), h );
			const width = Math.min( rect.width, w - x );
			const height = Math.min( rect.height, h - y );

			// 否定形で比較し、NaNの混入もここで弾く（setViewportはnon-finiteをエラーにする）
			if ( ! ( width > 0 ) || ! ( height > 0 ) ) return;

			rect = { x, y, width, height };

		}

		// フレーム記録中（drawPass通知経由）はレンダラーのencoderへ差し込み、
		// パス出力直後の内容を写す。フレーム外では自前でsubmitする
		this._copyPass.render( view, [ s.view ], { rect, encoder: this._renderer.frameEncoder || undefined } );

	}

	public drawToCanvas( renderView: RenderViewContract, canvas: HTMLCanvasElement ) {

		const renderer = this._renderer;
		const device = renderer.device;
		const view = renderView as RenderView;

		if ( ! device || ! view.outputView ) return;

		// device は canvas に縛られないので、canvas ごとに configure して present パスを直接打つ
		let context = canvas === renderer.canvas ? renderer.context : this._canvasContexts.get( canvas );

		if ( ! context ) {

			context = canvas.getContext( 'webgpu' )!;
			context.configure( { device, format: renderer.canvasFormat, alphaMode: 'opaque' } );
			this._canvasContexts.set( canvas, context );

		}

		const encoder = device.createCommandEncoder();

		renderer.renderPresent( device, encoder, context.getCurrentTexture().createView(), view );

		device.queue.submit( [ encoder.finish() ] );

	}

	public drawTexture( texture: unknown, target: EditorTarget ) {

		const device = this._ready();
		const dst = target as GPUEditorTarget;

		if ( ! device || ! this._copyPass || ! dst.view ) return;

		// TexProcedural が createView() でビューを返す。未ビルドの間（null）は
		// ゴミが残らないようターゲットを空にしておく
		const source = texture as { createView?: () => GPUTextureView | null };

		if ( ! source || typeof source.createView !== 'function' || ! source.createView() ) {

			this._clear( device, dst.view );

			return;

		}

		this._copyPass.render( dst.view, [ source.createView()! ], { clear: true } );

	}

	private _clear( device: GPUDevice, view: GPUTextureView ) {

		const encoder = device.createCommandEncoder();

		encoder.beginRenderPass( {
			label: 'editorClear',
			colorAttachments: [ {
				view,
				clearValue: { r: 0, g: 0, b: 0, a: 1 },
				loadOp: 'clear',
				storeOp: 'store',
			} ],
		} ).end();

		device.queue.submit( [ encoder.finish() ] );

	}

	// WebGPUの読み戻しはバッファのマッピング待ちが要るため非同期。契約側も Promise で揃えている
	public async readPixels( target: EditorTarget ) {

		const device = this._ready();
		const t = target as GPUEditorTarget;

		if ( ! device || ! t.texture ) return new Uint8Array( Math.max( t.width * t.height * 4, 4 ) );

		// copyTextureToBuffer は行あたり256バイト境界を要求する
		const bytesPerRow = Math.ceil( t.width * 8 / 256 ) * 256;

		const buffer = device.createBuffer( {
			label: 'editorReadback',
			size: bytesPerRow * t.height,
			usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
		} );

		const encoder = device.createCommandEncoder();

		encoder.copyTextureToBuffer(
			{ texture: t.texture },
			{ buffer, bytesPerRow },
			{ width: t.width, height: t.height }
		);

		device.queue.submit( [ encoder.finish() ] );

		await buffer.mapAsync( GPUMapMode.READ );

		const source = new Uint16Array( buffer.getMappedRange() );
		const out = new Uint8Array( t.width * t.height * 4 );

		// 読み出し結果は行0が上。共有側がGLの下原点前提で反転するので、ここで揃えておく
		for ( let y = 0; y < t.height; y ++ ) {

			const row = ( t.height - 1 - y ) * bytesPerRow / 2;

			for ( let x = 0; x < t.width * 4; x ++ ) {

				const v = halfToFloat( source[ row + x ] );

				out[ y * t.width * 4 + x ] = Math.round( Math.min( Math.max( v, 0 ), 1 ) * 255 );

			}

		}

		buffer.unmap();
		buffer.destroy();

		return out;

	}

	// outputView をターゲットへ写してから readPixels で読む。
	// outputView はパイプライン構成しだいで別のテクスチャを指すので、書式とサイズが決まっているターゲットを経由する
	public readView( renderView: RenderViewContract ) {

		const view = renderView as RenderView;

		if ( ! view.outputView ) {

			return Promise.reject( new Error( 'ビューがまだ描かれていません（render の後に呼んでください）' ) );

		}

		if ( ! this._viewTarget ) this._viewTarget = this.createTarget();

		this.blit( view, new GPUEditorFrame( view.outputView, view.targets.outputWidth, view.targets.outputHeight ), this._viewTarget );

		return this.readPixels( this._viewTarget );

	}

	/*-------------------------------
		Resource
	-------------------------------*/

	public createTarget( opt?: { size?: MTP.Vector } ) {

		const device = this._ready();
		const size = opt && opt.size || this._renderer.resolution;
		const target = new GPUEditorTarget( ! ( opt && opt.size ) );

		if ( device ) target.reset( device, size.x, size.y );

		this._targets.push( target );

		return target;

	}

	// 解像度追従のターゲットは使うビューの大きさへ都度合わせるので、ここでは作り置きを捨てるだけにする
	public resize( resolution: MTP.Vector ) {

		const device = this._ready();

		if ( ! device ) return;

		this._fullscreenTarget.reset( device, resolution.x, resolution.y );

		for ( let i = 0; i < this._targets.length; i ++ ) {

			const target = this._targets[ i ];

			if ( target.autoResize ) target.reset( device, resolution.x, resolution.y );

		}

	}

	public onDrawPass( cb: ( frame: EditorFrame, label: string ) => void ) {

		const listener = ( view?: GPUTextureView, width?: number, height?: number, label?: string ) => {

			if ( ! view ) return;

			cb( new GPUEditorFrame( view, width || 1, height || 1 ), label || '' );

		};

		this._renderer.on( 'drawPass', listener );

		return () => this._renderer.off( 'drawPass', listener );

	}

	/*-------------------------------
		Recipes
	-------------------------------*/

	public materials = {

		flat: ( opt: { color: number[]; lines?: boolean; depthTest?: boolean; depthWrite?: boolean } ): MaterialContract => new Material( {
			name: 'editorFlat',
			wgsl: flatWgsl,
			phase: [ 'forward' ],
			drawType: opt.lines ? 'LINES' : 'TRIANGLES',
			depthTest: opt.depthTest ?? true,
			depthWrite: opt.depthWrite ?? true,
			// colorは参照のまま保持し、書き換えが描画に反映されるようにする
			uniforms: { uColor: { value: opt.color, type: '3fv' } },
		} ),

		mask: (): MaterialContract => new Material( {
			name: 'editorMask',
			wgsl: maskWgsl,
			phase: [ 'forward' ],
			depthTest: false,
		} ),

		// 半透明で重ねるので深度は読むだけにする
		grid: ( opt: { color: number[]; params: number[] } ): MaterialContract => new Material( {
			name: 'editorGrid',
			wgsl: gridWgsl,
			phase: [ 'forward' ],
			depthWrite: false,
			uniforms: {
				uColor: { value: opt.color, type: '3fv' },
				uParams: { value: opt.params, type: '3fv' },
			},
		} ),

	};

	public recipes = {

		outline: ( mask: EditorTarget, color: number[] ): EditorRecipe =>
			new GPUEditorRecipe( mask as GPUEditorTarget, color ),

	};

}

// 16bit float を数値へ戻す（読み戻した rgba16float を8bitへ詰め直すため）
const halfToFloat = ( value: number ) => {

	const sign = ( value & 0x8000 ) ? - 1 : 1;
	const exponent = ( value & 0x7C00 ) >> 10;
	const fraction = value & 0x03FF;

	if ( exponent === 0 ) return sign * Math.pow( 2, - 14 ) * ( fraction / 1024 );

	if ( exponent === 0x1F ) return fraction ? NaN : sign * Infinity;

	return sign * Math.pow( 2, exponent - 15 ) * ( 1 + fraction / 1024 );

};

// エディタ描画のWebGPU実装を組み立てる（@or-rendererの供給口）
export const createEditorDraw = ( engine: EngineContract<Renderer> ): EditorDrawContract => new WebGPUEditorDraw( engine.renderer );
