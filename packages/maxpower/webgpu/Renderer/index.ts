import * as BSP from 'basepower';
import * as MTP from 'mathpower';

import { Camera } from '../../core/Components/Camera';
import { Light } from '../../core/Components/Light';
import { Mesh } from '../../core/Components/Mesh';
import { TONE_MAP_TYPES } from '../../core/Contracts/RenderViewContract';
import { Serializable } from '../../core/Serializable';
import { isOfflineTimeJump } from '../../core/utils/TimeJump';
import {
	CLIP_CORRECTION,
	DEPTH_FORMAT,
	ENVMAP_FORMAT,
	ENVMAP_SIZE,
	FORWARD_LIGHT_BINDING,
	FORWARD_PREPASS_ATTACHMENTS,
	FRAME_FIELDS,
	GBUFFER_ATTACHMENTS,
	GBUFFER_BYTES_PER_SAMPLE,
	GBUFFER_TARGETS,
	GROUP_FORWARD,
	GROUP_FRAME,
	GROUP_MATERIAL,
	GROUP_OBJECT,
	OBJECT_FIELDS,
	SCENE_FORMAT,
	SHADOW_FORMAT,
	lightBindGroupEntries,
	materialTextureBinding,
} from '../backend/Bindings';
import { GeometryBuffer, VERTEX_BUFFER_LAYOUT } from '../backend/GeometryBuffer';
import { onShaderReload, requestShaderReload } from '../backend/HotReload';
import { UniformBinder } from '../backend/UniformBinder';
import { PostProcessPipeline } from '../Components/PostProcessPipeline';
import { Material } from '../Material';
import { PostProcessChain, PostProcessPass } from '../PostProcess';
import { TexProcedural } from '../TexProcedural';

import { ENVMAP_FAR, ENVMAP_ORIGIN, EnvMap } from './EnvMap';
import { GPUTimer } from './GPUTimer';
import { Lights, ShadowRender } from './Lights';
import { PipelinePostProcess } from './PipelinePostProcess';
import { RenderView } from './RenderView';
import presentWgsl from './shaders/present.wgsl';
import resolveWgsl from './shaders/resolve.wgsl';
import { ENVMAP_BINDING, ENVMAP_SAMPLER_BINDING, LIGHTSHAFT_BINDING, SSAO_BINDING, SSR_BINDING, buildShadingSource } from './shaders/shading';
import { Sky } from './Sky';

import type { EngineContract } from '../../core/Contracts/EngineContract';
import type { RendererContract } from '../../core/Contracts/RendererContract';
import type { PipelineConfig, RenderViewContract, RenderViewOptions, ToneMapType } from '../../core/Contracts/RenderViewContract';
import type { TexProceduralParam } from '../../core/Contracts/TexProceduralContract';
import type { Entity, EntityUpdateEvent } from '../../core/Entity';
import type { Geometry } from '../../core/Geometry';
import type { MaterialPhase } from '../Material';
import type { PostProcessPassParam } from '../PostProcess';

// HMRで差し替わるシェーダー資源の供給元。playerでは初期値のまま使われる
let hotPipelinePostProcess = PipelinePostProcess;
let hotEnvMap = EnvMap;
let hotBuildShadingSource = buildShadingSource;
let hotPresentWgsl = presentWgsl;
let hotResolveWgsl = resolveWgsl;

if ( import.meta.hot ) {

	import.meta.hot.accept( './PipelinePostProcess', ( m ) => {

		if ( m ) hotPipelinePostProcess = m.PipelinePostProcess;

		requestShaderReload();

	} );

	import.meta.hot.accept( './EnvMap', ( m ) => {

		if ( m ) hotEnvMap = m.EnvMap;

		requestShaderReload();

	} );

	import.meta.hot.accept( './shaders/shading', ( m ) => {

		if ( m ) hotBuildShadingSource = m.buildShadingSource;

		requestShaderReload();

	} );

	import.meta.hot.accept( './shaders/present.wgsl', ( m ) => {

		if ( m ) hotPresentWgsl = m.default;

		requestShaderReload();

	} );

	import.meta.hot.accept( './shaders/resolve.wgsl', ( m ) => {

		if ( m ) hotResolveWgsl = m.default;

		requestShaderReload();

	} );

}

// mesh.materialはバックエンド不透明型なので、webgpu側でMaterialへ絞る（未設定時は既定マテリアル）
const _defaultMaterial = new Material( { name: 'default' } );

const getMaterial = ( mesh: Mesh ) => ( mesh.material || _defaultMaterial ) as Material;

// 描画パスの種類。マテリアルのフェーズに、不透明の forward が gBuffer の段で位置・法線・速度を先に書くパスを足したもの
type DrawPass = MaterialPhase | 'forwardPrepass';

type MaterialResource = {
	// パスごとのパイプライン。マテリアルが参加しないパスは null。
	// パス名の文字列で引くので、player ビルドの property mangle で改名されない Map で持つ
	pipelines: Map<DrawPass, GPURenderPipeline | null>;
	// uniform / storage / テクスチャのいずれも持たないマテリアルは group2 ごと存在しない
	binder: UniformBinder | null;
	materialLayout: GPUBindGroupLayout | null;
	// storageのピンポン読み側は毎フレーム入れ替わるため、パリティの組ごとに持つ
	bindGroups: Map<number, GPUBindGroup>;
	// bind group が参照しているテクスチャの実体。差し替わったら bindGroups を作り直す
	textureViews: ( GPUTextureView | null )[];
}

// GPUCompute が実装する、フレーム先頭の compute pass で走るタスク
export interface ComputeTask {
	encode( device: GPUDevice, pass: GPUComputePassEncoder, uniformLayout: GPUBindGroupLayout, frameBindGroup: GPUBindGroup ): void;
}

// TexProcedural が実装する、フレーム先頭で走るテクスチャ描画タスク
export interface TexRenderTask {
	encode( device: GPUDevice, encoder: GPUCommandEncoder, frameBindGroup: GPUBindGroup ): void;
}

type ObjectResource = {
	binder: UniformBinder;
	bindGroup: GPUBindGroup;
}

// scene.json に renderer/pipeline が無いときの値。reset でもここへ戻る
const createDefaultPipelineConfig = (): PipelineConfig => ( {
	motionBlur: true,
	motionBlurPower: 1.0,
	ssr: true,
	ssao: true,
	lightShaft: true,
	dof: true,
	exposure: 0,
	toneMap: true,
	toneMapType: 'aces',
	bloom: true,
	bloomThreshold: 1.0,
	bloomBrightness: 0.1,
	sss: false,
	sssRadius: 0.05,
} );

type RenderStack = {
	light: Entity[];
	shadowMap: Entity[];
	deferred: Entity[];
	// forward のうち不透明のもの。透明のものは transparent に分ける
	forward: Entity[];
	transparent: Entity[];
	envMap: Entity[];
}

export class Renderer extends Serializable implements RendererContract {

	public readonly canvas: HTMLCanvasElement;
	public globalUniforms: BSP.Uniforms;
	public resolution: MTP.Vector;
	// シーン本来のパイプライン設定（シリアライズ対象）。ビューごとの上書きは RenderView が重ねる
	public pipelineConfig: PipelineConfig;

	// device
	private _context: GPUCanvasContext | null;
	private _device: GPUDevice | null;
	private _canvasFormat: GPUTextureFormat;

	// layout
	private _uniformLayout: GPUBindGroupLayout | null;
	private _gBufferLayout: GPUBindGroupLayout | null;
	private _sceneLayout: GPUBindGroupLayout | null;
	private _forwardLayout: GPUBindGroupLayout | null;
	// group2を持たないマテリアルのforward系パイプラインで、group3の位置を保つための空レイアウト
	private _emptyMaterialLayout: GPUBindGroupLayout | null;

	// bindings
	// シーン共通のフレーム uniform（compute / .tex が使う。カメラはシーンカメラ）。ビューの描画は各 RenderView の frame を使う
	private _frameUniforms: BSP.Uniforms;
	private _objectUniforms: BSP.Uniforms;
	private _frameBinder: UniformBinder | null;
	private _frameBindGroup: GPUBindGroup | null;

	// views
	private _views: RenderView[];

	// pass
	public sky: Sky;
	// reset で空を作り直すために保持する
	private _engine: EngineContract;
	private _lights: Lights | null;
	private _envMap: EnvMap | null;
	// 直前の prepareScene の時刻（event.timeElapsed）。offline で時刻が飛んだかを見る
	private _prevTimeElapsed?: number;
	private _shadingPipeline: GPURenderPipeline | null;
	private _presentPipeline: GPURenderPipeline | null;
	// スーパーサンプリングの縮小。倍率ごとに作る（倍率は override 定数）
	private _resolvePipelines: Map<string, GPURenderPipeline>;
	private _refractionSampler: GPUSampler | null;
	private _emptyMaterialBindGroup: GPUBindGroup | null;

	// フレームのコマンド記録中だけ有効。drawPass通知を受けたエディタのblitが
	// パス出力直後の位置へ差し込むために参照する
	private _frameEncoder: GPUCommandEncoder | null;
	// パスごとの GPU の時間の計測。DEV で timestamp-query を使えるときだけ作る
	private _gpuTimer?: GPUTimer;
	// DEV のプロファイラーが測っている数（RendererContract の profiling）
	public profiling?: number;

	// cache
	private _materialResources: Map<Material, MaterialResource>;
	private _objectResources: Map<Entity, ObjectResource>;
	private _geometryBuffers: Map<Geometry, GeometryBuffer>;
	private _editorPipelines: Map<Material, Map<string, GPURenderPipeline>>;

	// uncapturederror で console.error に流した文面。reset とシェーダーの差し替えで忘れる
	private _reportedErrors: Set<string>;

	// compute
	private _computeQueue: Set<ComputeTask>;

	// プロシージャルテクスチャ。deviceの準備前から予約できるようフレーム先頭で消化する
	private _texQueue: Set<TexRenderTask>;

	// シーンカメラで描いたビューの中心深度（オートフォーカスが読む）
	private _centerDepth: number | null;

	// frame（prepareScene で集め、同フレームの render が使う）
	private _stack: RenderStack;
	private _sceneCamera: Entity | null;

	// tmp
	private _normalMatrix: MTP.Matrix;
	private _passResolution: MTP.Vector;
	private _passPixelSize: MTP.Vector;

	constructor( canvas: HTMLCanvasElement, engine: EngineContract ) {

		super();

		this.canvas = canvas;
		this.globalUniforms = {};
		this.resolution = new MTP.Vector();
		this.pipelineConfig = createDefaultPipelineConfig();

		this._context = canvas.getContext( 'webgpu' );
		this._device = null;
		this._canvasFormat = 'bgra8unorm';

		this._uniformLayout = null;
		this._gBufferLayout = null;
		this._sceneLayout = null;
		this._forwardLayout = null;
		this._emptyMaterialLayout = null;
		this._frameEncoder = null;

		// 時間・解像度は engine の globalUniforms から入る
		this._frameUniforms = {
			uCameraNear: { value: 0.1, type: '1f' },
			uCameraFar: { value: 1000, type: '1f' },
			uCameraPosition: { value: new MTP.Vector(), type: '3fv' },
			uViewMatrix: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uProjectionMatrix: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uProjectionMatrixInverse: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uCameraMatrix: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uViewMatrixPrev: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uProjectionMatrixPrev: { value: new MTP.Matrix(), type: 'Matrix4fv' },
		};

		this._objectUniforms = {
			uModelMatrix: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uNormalMatrix: { value: new MTP.Matrix(), type: 'Matrix4fv' },
			uModelMatrixPrev: { value: new MTP.Matrix(), type: 'Matrix4fv' },
		};

		this._frameBinder = null;
		this._frameBindGroup = null;

		this._views = [];
		this._lights = null;
		this._envMap = null;
		this._shadingPipeline = null;
		this._presentPipeline = null;
		this._resolvePipelines = new Map();
		this._refractionSampler = null;
		this._emptyMaterialBindGroup = null;

		this._materialResources = new Map();
		this._objectResources = new Map();
		this._geometryBuffers = new Map();
		this._editorPipelines = new Map();
		this._reportedErrors = new Set();

		this._computeQueue = new Set();
		this._texQueue = new Set();

		this._centerDepth = null;

		this._stack = { light: [], shadowMap: [], deferred: [], forward: [], transparent: [], envMap: [] };
		this._sceneCamera = null;
		this._normalMatrix = this._objectUniforms.uNormalMatrix.value;
		this._passResolution = new MTP.Vector();
		this._passPixelSize = new MTP.Vector();

		this._engine = engine;
		this.sky = new Sky( engine );

		this._registerFields();

		this._init();

		if ( import.meta.hot ) {

			// シェーダーHMR: 差し替え済みのソースから、シェーダー由来のGPU資源を一括で作り直す
			onShaderReload( () => {

				const device = this._device;

				if ( ! device ) return;

				this._materialResources.forEach( ( resource ) => resource.binder?.dispose() );
				this._materialResources.clear();
				this._editorPipelines.clear();

				// 直したシェーダーで同じ間違いをしたときにも出るように
				this._reportedErrors.clear();

				this._envMap!.dispose();
				this._envMap = new hotEnvMap( device, this._uniformLayout! );

				this._createScreenPipelines( device );

				for ( let i = 0; i < this._views.length; i ++ ) {

					const view = this._views[ i ];

					view.pipeline?.dispose();
					view.pipeline = null;
					this._ensureView( device, view );

				}

			} );

		}

	}

	// scene.json の renderer 直下に入る空の設定（webgl側と同じキー）
	private _registerFields() {

		const skyDir = this.fieldDir( 'sky' );

		skyDir.field( 'skyColor',
			() => this.sky.color.getElm( 'vec3' ),
			( v: number[] ) => {

				this.sky.color.set( v[ 0 ], v[ 1 ], v[ 2 ] );

			},
			{ format: { type: 'color' } }
		);

		skyDir.field( 'groundColor',
			() => this.sky.groundColor.getElm( 'vec3' ),
			( v: number[] ) => {

				this.sky.groundColor.set( v[ 0 ], v[ 1 ], v[ 2 ] );

			},
			{ format: { type: 'color' } }
		);

		skyDir.field( 'intensity',
			() => this.sky.intensity,
			( v: number ) => {

				this.sky.intensity = v;

			},
			{ step: 0.1 }
		);

		const pipeline = this.fieldDir( 'pipeline' );

		// 露出はトーンマップを切っても掛かるので、トーンマップとは別のフォルダに置く
		pipeline.dir( 'exposure' ).field( 'ev', () => this.pipelineConfig.exposure ?? 0, ( v: number ) => {

			this.applyPipelineConfig( { exposure: v } );

		}, { step: 0.1 } );

		( [ 'motionBlur', 'ssr', 'ssao', 'dof', 'lightShaft', 'toneMap', 'bloom' ] as const ).forEach( ( key ) => {

			const dir = pipeline.dir( key );

			dir.field( 'enabled', () => this.pipelineConfig[ key ] ?? true, ( v: boolean ) => {

				this.applyPipelineConfig( { [ key ]: v } );

			} );

			if ( key === 'toneMap' ) {

				dir.field( 'type', () => this.pipelineConfig.toneMapType ?? 'aces', ( v: ToneMapType ) => {

					this.applyPipelineConfig( { toneMapType: v } );

				}, { format: { type: 'select', list: [ ...TONE_MAP_TYPES ] } } );

			}

			if ( key === 'motionBlur' ) {

				dir.field( 'power', () => this.pipelineConfig.motionBlurPower ?? 1.0, ( v: number ) => {

					this.applyPipelineConfig( { motionBlurPower: v } );

				}, { step: 0.1 } );

			}

			if ( key === 'bloom' ) {

				dir.field( 'threshold', () => this.pipelineConfig.bloomThreshold ?? 1.0, ( v: number ) => {

					this.applyPipelineConfig( { bloomThreshold: v } );

				}, { step: 0.1 } );

				dir.field( 'brightness', () => this.pipelineConfig.bloomBrightness ?? 0.1, ( v: number ) => {

					this.applyPipelineConfig( { bloomBrightness: v } );

				}, { step: 0.01 } );

			}

		} );

		// 中間バッファを出力の scale 倍で描いて縮める。exportOnly なら書き出し（MP4・shot / frames）だけに掛ける
		const superSampling = pipeline.dir( 'superSampling' );

		superSampling.field( 'scale', () => this.pipelineConfig.superSampling ?? 1, ( v: number ) => {

			this.applyPipelineConfig( { superSampling: Math.max( 1, Math.round( v ) ) } );

		}, { min: 1, max: 4, step: 1 } );

		superSampling.field( 'exportOnly', () => this.pipelineConfig.superSamplingExportOnly ?? false, ( v: boolean ) => {

			this.applyPipelineConfig( { superSamplingExportOnly: v } );

		} );

		// sss は使う作品だけが有効にするので、他のパスと違い既定はオフ
		const sss = pipeline.dir( 'sss' );

		sss.field( 'enabled', () => this.pipelineConfig.sss ?? false, ( v: boolean ) => {

			this.applyPipelineConfig( { sss: v } );

		} );

		sss.field( 'radius', () => this.pipelineConfig.sssRadius ?? 0.05, ( v: number ) => {

			this.applyPipelineConfig( { sssRadius: v } );

		}, { step: 0.01 } );

	}

	/*-------------------------------
		Init
	-------------------------------*/

	// adapter / device を取得してコンテキストとパス共通のリソースを構成する。
	// 準備できるまで描画はすべてスキップされる
	private async _init() {

		const gpu = navigator.gpu;

		if ( ! gpu || ! this._context ) {

			console.error( '[webgpu] navigator.gpu がありません（WebGPU非対応、またはsecure contextではありません）' );

			return;

		}

		const adapter = await gpu.requestAdapter();

		if ( ! adapter ) {

			console.error( '[webgpu] requestAdapter() が null を返しました' );

			return;

		}

		// gBufferのMRT5は既定上限（32 bytes/sample）を超えるため引き上げを要求する
		if ( adapter.limits.maxColorAttachmentBytesPerSample < GBUFFER_BYTES_PER_SAMPLE ) {

			console.error( `[webgpu] maxColorAttachmentBytesPerSample が足りません（必要 ${GBUFFER_BYTES_PER_SAMPLE} / 上限 ${adapter.limits.maxColorAttachmentBytesPerSample}）` );

			return;

		}

		const deviceDescriptor: GPUDeviceDescriptor = {
			requiredLimits: { maxColorAttachmentBytesPerSample: GBUFFER_BYTES_PER_SAMPLE },
		};

		const timestampQuery = import.meta.env.DEV && adapter.features.has( 'timestamp-query' );

		if ( timestampQuery ) {

			deviceDescriptor.requiredFeatures = [ 'timestamp-query' ];

		}

		const device = await adapter.requestDevice( deviceDescriptor );

		if ( timestampQuery ) {

			this._gpuTimer = new GPUTimer( device, ( times ) => this.emit( 'gpuTimes', [ times ] ) );

		}

		// 無効なパイプライン（WGSL のコンパイルに失敗したものなど）を使うと、「previous error で無効」というエラーが毎フレーム出続ける。
		// そのまま流すと、エラーを溜める側（直近の件数だけ持つ）から原因のエラーが数秒で押し出されて分からなくなるので、同じ文面は1回だけ出す
		device.addEventListener( 'uncapturederror', ( e ) => {

			const message = ( e as GPUUncapturedErrorEvent ).error.message;

			if ( this._reportedErrors.has( message ) ) return;

			this._reportedErrors.add( message );

			console.error( '[webgpu]', message );

		} );

		this._canvasFormat = gpu.getPreferredCanvasFormat();
		this._context.configure( { device, format: this._canvasFormat, alphaMode: 'opaque' } );

		// フレーム / オブジェクト / マテリアルは binding0 のuniform bufferひとつという同じ形なので、レイアウトは1つを共有する。
		// COMPUTE はフレームのbind groupを compute pass でも使い回すために含めている
		this._uniformLayout = device.createBindGroupLayout( {
			label: 'uniform',
			entries: [ {
				binding: 0,
				visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE,
				buffer: { type: 'uniform' },
			} ],
		} );

		this._gBufferLayout = device.createBindGroupLayout( {
			label: 'gBuffer',
			entries: [
				...GBUFFER_ATTACHMENTS.map( ( attachment, i ) => ( {
					binding: i,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: attachment.sampleType },
				} ) ),
				{
					binding: ENVMAP_BINDING,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: 'float' as const, viewDimension: 'cube' as const },
				},
				{
					binding: ENVMAP_SAMPLER_BINDING,
					visibility: GPUShaderStage.FRAGMENT,
					sampler: { type: 'filtering' as const },
				},
				{
					binding: SSAO_BINDING,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: 'float' as const },
				},
				{
					binding: LIGHTSHAFT_BINDING,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: 'float' as const },
				},
				{
					binding: SSR_BINDING,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: 'float' as const },
				},
			],
		} );

		this._sceneLayout = device.createBindGroupLayout( {
			label: 'scene',
			entries: [ {
				binding: 0,
				visibility: GPUShaderStage.FRAGMENT,
				texture: { sampleType: 'float' },
			} ],
		} );

		// forward系のパイプラインの group3。binding の並びは Bindings の buildShaderSource の宣言と同じ
		this._forwardLayout = device.createBindGroupLayout( {
			label: 'forward',
			entries: [
				{
					binding: 0,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: 'float' },
				},
				{
					binding: 1,
					visibility: GPUShaderStage.FRAGMENT,
					sampler: { type: 'filtering' },
				},
				{
					binding: 2,
					visibility: GPUShaderStage.FRAGMENT,
					texture: { sampleType: 'float', viewDimension: 'cube' },
				},
				{
					binding: 3,
					visibility: GPUShaderStage.FRAGMENT,
					sampler: { type: 'filtering' },
				},
				...lightBindGroupEntries( FORWARD_LIGHT_BINDING ),
			],
		} );

		this._refractionSampler = device.createSampler( {
			label: 'refraction',
			magFilter: 'linear',
			minFilter: 'linear',
			addressModeU: 'clamp-to-edge',
			addressModeV: 'clamp-to-edge',
		} );

		this._emptyMaterialLayout = device.createBindGroupLayout( { label: 'emptyMaterial', entries: [] } );
		this._emptyMaterialBindGroup = device.createBindGroup( { label: 'emptyMaterial', layout: this._emptyMaterialLayout, entries: [] } );

		this._frameBinder = new UniformBinder( device, FRAME_FIELDS, 'frame' );
		this._frameBindGroup = device.createBindGroup( {
			label: 'frame',
			layout: this._uniformLayout,
			entries: [ { binding: 0, resource: { buffer: this._frameBinder.buffer } } ],
		} );

		this._lights = new Lights( device, this._uniformLayout );
		this._envMap = new hotEnvMap( device, this._uniformLayout );
		this._createScreenPipelines( device );

		this._device = device;

	}

	// ビューの GPU 資源を device が揃ってから組み立てる（フレーム uniform・ポストプロセス・中間バッファ）
	private _ensureView( device: GPUDevice, view: RenderView ) {

		if ( ! view.frameBinder ) {

			view.frameBinder = new UniformBinder( device, FRAME_FIELDS, 'frame' );
			view.frameBindGroup = device.createBindGroup( {
				label: 'frame',
				layout: this._uniformLayout!,
				entries: [ { binding: 0, resource: { buffer: view.frameBinder.buffer } } ],
			} );

		}

		if ( ! view.pipeline ) {

			view.pipeline = new hotPipelinePostProcess( device, this._uniformLayout!, this._lights!.bindGroupLayout, this._passResolution, this._passPixelSize );
			view.applyPipelineConfig();

			if ( view.targets.width > 0 ) this._connectTargets( device, view );

		}

		const size = view.size || this.resolution;
		const width = Math.floor( size.x );
		const height = Math.floor( size.y );

		// 中間バッファがテクスチャの上限を超えない倍率に抑える
		const maxScale = Math.floor( device.limits.maxTextureDimension2D / Math.max( width, height, 1 ) );

		this._setTargetSize( device, view, width, height, Math.max( 1, Math.min( view.superSampling, maxScale ) ) );

	}

	// シェーディングとpresentのパイプラインを作る
	private _createScreenPipelines( device: GPUDevice ) {

		const shadingModule = device.createShaderModule( { label: 'shading', code: hotBuildShadingSource() } );

		this._shadingPipeline = device.createRenderPipeline( {
			label: 'shading',
			layout: device.createPipelineLayout( {
				bindGroupLayouts: [ this._uniformLayout!, this._gBufferLayout!, this._lights!.bindGroupLayout ],
			} ),
			vertex: { module: shadingModule, entryPoint: 'vsMain' },
			fragment: { module: shadingModule, entryPoint: 'fsMain', targets: [ { format: SCENE_FORMAT }, { format: SCENE_FORMAT } ] },
			primitive: { topology: 'triangle-list' },
		} );

		this._resolvePipelines.clear();

		const presentModule = device.createShaderModule( { label: 'present', code: hotPresentWgsl } );

		this._presentPipeline = device.createRenderPipeline( {
			label: 'present',
			layout: device.createPipelineLayout( { bindGroupLayouts: [ this._sceneLayout! ] } ),
			vertex: { module: presentModule, entryPoint: 'vsMain' },
			fragment: { module: presentModule, entryPoint: 'fsMain', targets: [ { format: this._canvasFormat } ] },
			primitive: { topology: 'triangle-list' },
		} );

	}

	/*-------------------------------
		Render
	-------------------------------*/

	public createView( opt?: RenderViewOptions ): RenderView {

		const view = new RenderView( {
			sceneConfig: this.pipelineConfig,
			offscreen: opt?.offscreen ?? false,
			export: opt?.export ?? false,
			onDispose: ( v ) => {

				this._views.splice( this._views.indexOf( v ), 1 );

			},
		} );

		this._views.push( view );

		return view;

	}

	// フレーム1回。描画対象の収集と、視点に依らない資源（compute / .tex / spot のシャドウ / 環境マップ）の更新
	public prepareScene( root: Entity, event: EntityUpdateEvent ) {

		const device = this._device;
		const lights = this._lights;

		if ( ! device || ! lights || ! this._frameBinder ) return;

		if ( this.resolution.x < 1 || this.resolution.y < 1 ) return;

		// stack

		this._resetStack();
		this._collectRenderStack( root, true );
		this._collectRenderStack( this.sky.entity, true );

		const byRenderOrder = ( a: Entity, b: Entity ) =>
			getMaterial( a.getComponent( Mesh )! ).renderOrder - getMaterial( b.getComponent( Mesh )! ).renderOrder;

		this._stack.forward.sort( byRenderOrder );
		this._stack.transparent.sort( byRenderOrder );

		const shadowMapResized = lights.update( this._stack.light );

		// ビューの資源はここで揃える（envMap の描画が最初のビューの refraction を読むため）

		for ( let i = 0; i < this._views.length; i ++ ) {

			const view = this._views[ i ];

			// forwardBindGroup がシャドウマップを指しているので、作り直されたら張り直す
			if ( shadowMapResized && view.pipeline && view.targets.width > 0 ) this._connectTargets( device, view );

			this._ensureView( device, view );

		}

		// frame（シーン共通。カメラはシーンカメラ）

		const sceneCamera = this._sceneCamera;
		const camera = sceneCamera ? sceneCamera.getComponentsByTag<Camera>( 'camera' )[ 0 ] : undefined;

		if ( sceneCamera && camera ) this._writeCameraUniforms( this._frameUniforms, sceneCamera, camera );

		this._frameBinder.update( this.globalUniforms, this._frameUniforms );

		// pass

		const encoder = device.createCommandEncoder();

		this._frameEncoder = encoder;

		if ( import.meta.env.DEV && this._gpuTimer ) {

			this._gpuTimer.beginFrame( !! this.profiling );
			this._gpuTimer.wrap( encoder, null );

		}

		this._renderTexProcedurals( device, encoder );
		this._renderCompute( device, encoder );
		this._renderShadowMaps( device, encoder, lights.shadowRenders );

		// shot が時刻を飛ばして撮り始めたら、それまでのコマの積算を捨てる（撮るたびに同じ絵にするため）。
		// offline で時刻を飛ばすのは dev サーバーの shot だけなので、player には入れない
		if ( import.meta.env.DEV ) {

			if ( isOfflineTimeJump( this._prevTimeElapsed, event ) ) {

				this._envMap!.discardHistory();

			}

			this._prevTimeElapsed = event.timeElapsed;

		}

		this.sky.place( ENVMAP_ORIGIN, ENVMAP_ORIGIN, ENVMAP_FAR );
		this._renderEnvMap( device, encoder );

		this._frameEncoder = null;

		if ( import.meta.env.DEV && this._gpuTimer ) {

			this._gpuTimer.resolve( encoder );

		}

		device.queue.submit( [ encoder.finish() ] );

	}

	// view の視点でシーンを view の出力テクスチャまで描く。prepareScene の後に呼ぶ
	public render( viewContract: RenderViewContract, _event: EntityUpdateEvent ) {

		const device = this._device;
		const lights = this._lights;
		const view = viewContract as RenderView;
		const pipeline = view.pipeline;
		const frameBindGroup = view.frameBindGroup;

		if ( ! device || ! lights || ! pipeline || ! view.frameBinder || ! frameBindGroup ) return;

		if ( view.targets.width === 0 || view.targets.height === 0 ) return;

		const cameraEntity = view.camera || this._sceneCamera;

		if ( ! cameraEntity ) return;

		const camera = cameraEntity.getComponentsByTag<Camera>( 'camera' )[ 0 ];

		if ( ! camera ) return;

		// frame

		this._writeCameraUniforms( view.frameUniforms, cameraEntity, camera );

		( view.frameUniforms.uResolution.value as MTP.Vector ).set( view.targets.width, view.targets.height );
		view.frameUniforms.uAspectRatio.value = view.targets.width / view.targets.height;

		view.frameBinder.update( this.globalUniforms, view.frameUniforms );

		// pass

		const encoder = device.createCommandEncoder();

		this._frameEncoder = encoder;

		if ( import.meta.env.DEV && this._gpuTimer ) {

			this._gpuTimer.wrap( encoder, view );

		}

		const onPass = import.meta.env.DEV
			? ( p: { name: string, targetView: GPUTextureView | null, width: number, height: number } ) =>
				this._emitPass( p.targetView, p.width, p.height, p.name )
			: undefined;

		// directional のシャドウマップは描くビューのカメラ基準で範囲が変わるので、ビューごとに描き直す。
		// 描画先はビュー間で共有するが、ビューごとに submit するのでキュー順で前のビューの参照と混ざらない
		lights.fitDirectionalShadows( camera );
		this._renderShadowMaps( device, encoder, lights.directionalShadowRenders );

		// 空の行列はビューごとに書き分ける。writeBuffer と submit はキューの順に実行されるので、ビュー間で混ざらない
		this.sky.followCamera( cameraEntity, camera );
		this._renderGBuffer( device, encoder, view );

		pipeline.update( camera );
		pipeline.renderDeferred( device, encoder, frameBindGroup, view.targets.gBufferViews[ 0 ], lights.bindGroup, onPass );

		if ( view.gBufferSsrView !== pipeline.ssrView ) {

			this._createGBufferBindGroup( device, view );

		}

		this._renderShading( encoder, view );

		// forward はシーンバッファへ重ねるので、SSS の結果はシーンバッファへ写し戻す
		const sss = pipeline.renderSSS( device, encoder, frameBindGroup, view.targets.diffuseView!, onPass );

		if ( sss ) {

			encoder.copyTextureToTexture( { texture: sss }, { texture: view.targets.scene! }, [ view.targets.width, view.targets.height ] );

		}

		this._renderForward( device, encoder, view, this._stack.forward, 'forward' );

		// 次のフレームの SSR が引く。SSR はシェーディングより前に走るので、今フレームのシーンはまだ無い。
		// 透明の forward は SSR の当たり判定（gBuffer の段の位置）に入らないので、色にも入れないよう描く前に写す
		encoder.copyTextureToTexture( { texture: view.targets.scene! }, { texture: view.targets.prevScene! }, [ view.targets.width, view.targets.height ] );

		this._renderForward( device, encoder, view, this._stack.transparent, 'transparent' );

		// forwardもgBufferのpositionへ書くので、読み戻しはforwardの後に置く
		this._encodeFocusReadback( device, encoder, view, camera );

		let output = pipeline.renderPost( device, encoder, frameBindGroup, view.targets.sceneView!, onPass );

		// スーパーサンプリング中は、ここで出力の大きさへ縮める。プロジェクト側のポストプロセス（フィルムの粒など画素単位のもの）と
		// エディタの重ね描きは、出力の大きさで掛ける
		if ( view.targets.scale > 1 ) {

			output = this._renderResolve( device, encoder, view, output );

		}

		// プロジェクト側が差し込んだポストプロセス（どの視点で見ていてもシーンカメラのものを掛ける）
		const userPipeline = ( this._sceneCamera || cameraEntity ).getComponent( PostProcessPipeline );
		const userPostProcess = this._fitUserPostProcess( device, view, userPipeline ? userPipeline.params : null );

		if ( userPostProcess ) {

			output = userPostProcess.render( device, encoder, frameBindGroup, output );

		}

		view.outputView = output;

		if ( ! view.offscreen && this._context ) {

			this.renderPresent( device, encoder, this._context.getCurrentTexture().createView(), view );

		}

		this._frameEncoder = null;

		if ( import.meta.env.DEV && this._gpuTimer ) {

			this._gpuTimer.resolve( encoder );

		}

		device.queue.submit( [ encoder.finish() ] );

		this._resolveFocusReadback( view );

	}

	// カメラの姿勢と投影をフレーム uniform へ写す
	private _writeCameraUniforms( uniforms: BSP.Uniforms, cameraEntity: Entity, camera: Camera ) {

		const cameraMatrix = cameraEntity.matrixWorld.elm;
		const projectionMatrix = uniforms.uProjectionMatrix.value as MTP.Matrix;

		( uniforms.uCameraPosition.value as MTP.Vector ).set( cameraMatrix[ 12 ], cameraMatrix[ 13 ], cameraMatrix[ 14 ] );
		projectionMatrix.copy( CLIP_CORRECTION ).multiply( camera.projectionMatrix );
		( uniforms.uProjectionMatrixInverse.value as MTP.Matrix ).copy( projectionMatrix ).inverse();
		( uniforms.uProjectionMatrixPrev.value as MTP.Matrix ).copy( CLIP_CORRECTION ).multiply( camera.projectionMatrixPrev );
		uniforms.uCameraMatrix.value = cameraEntity.matrixWorld;
		uniforms.uViewMatrixPrev.value = camera.viewMatrixPrev;
		uniforms.uViewMatrix.value = camera.viewMatrix;
		uniforms.uCameraNear.value = camera.near;
		uniforms.uCameraFar.value = camera.far;

	}

	// 画面中心にあるシーンのビュー空間深度。リードバックが返るまでのフレームは直前の値を保つ
	public get centerDepth() {

		return this._centerDepth;

	}

	// gBufferのposition中心1pxをステージングバッファへ写す（結果はsubmit後に非同期で受け取る）
	private _encodeFocusReadback( device: GPUDevice, encoder: GPUCommandEncoder, view: RenderView, camera: Camera ) {

		// バッファがmap中（前回の読み出しがまだ返っていない）フレームはスキップする
		if ( view.focusReadbackBusy ) return;

		if ( ! view.focusReadbackBuffer ) {

			view.focusReadbackBuffer = device.createBuffer( {
				label: 'focusReadback',
				size: 16,
				usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
			} );

		}

		encoder.copyTextureToBuffer(
			{ texture: view.targets.gBuffer[ 0 ], origin: [ view.targets.width >> 1, view.targets.height >> 1 ] },
			{ buffer: view.focusReadbackBuffer },
			[ 1, 1 ]
		);

		// 深度化はエンコード時点のビュー行列で行う（解決時にはカメラが動いている）
		view.focusViewMatrix.copy( camera.viewMatrix );
		view.focusReadbackEncoded = true;

	}

	// submit済みのリードバックをmapして中心深度を更新する
	private _resolveFocusReadback( view: RenderView ) {

		if ( ! view.focusReadbackEncoded || ! view.focusReadbackBuffer ) return;

		view.focusReadbackEncoded = false;
		view.focusReadbackBusy = true;

		const buffer = view.focusReadbackBuffer;

		buffer.mapAsync( GPUMapMode.READ ).then( () => {

			const data = new Float32Array( buffer.getMappedRange() );

			// gBufferのクリア値（原点）は「何も描かれていない」とみなす
			if ( data[ 0 ] === 0 && data[ 1 ] === 0 && data[ 2 ] === 0 ) {

				view.centerDepth = null;

			} else {

				view.focusPosition.set( data[ 0 ], data[ 1 ], data[ 2 ], 1 );
				view.focusPosition.applyMatrix4( view.focusViewMatrix );
				view.centerDepth = - view.focusPosition.z;

			}

			// オートフォーカスはシーンカメラの属性なので、シーンカメラで描いたビューの値だけを公開する
			if ( ! view.camera ) this._centerDepth = view.centerDepth;

			buffer.unmap();

			view.focusReadbackBusy = false;

		} ).catch( () => {

			view.focusReadbackBusy = false;

		} );

	}

	public get frameEncoder() {

		return this._frameEncoder;

	}

	/*-------------------------------
		Compute
	-------------------------------*/

	// updateで登録されたGPGPUタスク。次のrenderのフレーム先頭でまとめて実行される
	public enqueueCompute( task: ComputeTask ) {

		this._computeQueue.add( task );

	}

	public cancelCompute( task: ComputeTask ) {

		this._computeQueue.delete( task );

	}

	// render()で登録されたテクスチャ描画タスク。次のrenderのフレーム先頭でまとめて実行される。
	// Setの挿入順＝Resourcesの依存解決順なので、依存テクスチャは先に描かれる
	public enqueueTexRender( task: TexRenderTask ) {

		this._texQueue.add( task );

	}

	public cancelTexRender( task: TexRenderTask ) {

		this._texQueue.delete( task );

	}

	private _renderTexProcedurals( device: GPUDevice, encoder: GPUCommandEncoder ) {

		if ( this._texQueue.size === 0 ) return;

		this._texQueue.forEach( ( task ) => {

			task.encode( device, encoder, this._frameBindGroup! );

		} );

		this._texQueue.clear();

	}

	// .tex の実体を組み立てる。実際の描画はフレーム先頭に予約される
	public createTexProcedural( param: TexProceduralParam ): TexProcedural {

		return new TexProcedural( this, param );

	}

	// キューのタスクを1つの compute pass で実行する
	private _renderCompute( device: GPUDevice, encoder: GPUCommandEncoder ) {

		if ( this._computeQueue.size === 0 ) return;

		const pass = encoder.beginComputePass( { label: 'gpuCompute' } );

		this._computeQueue.forEach( ( task ) => {

			task.encode( device, pass, this._uniformLayout!, this._frameBindGroup! );

		} );

		pass.end();

		this._computeQueue.clear();

	}

	// ライトごとに深度だけを描く。多くのマテリアルは fragment stage を持たないパイプラインで足りる
	private _renderShadowMaps( device: GPUDevice, encoder: GPUCommandEncoder, shadowRenders: ShadowRender[] ) {

		for ( let i = 0; i < shadowRenders.length; i ++ ) {

			const shadow = shadowRenders[ i ];

			const pass = encoder.beginRenderPass( {
				label: `shadowMap/${shadow.label}`,
				colorAttachments: [],
				depthStencilAttachment: {
					view: shadow.view,
					depthClearValue: 1.0,
					depthLoadOp: 'clear',
					depthStoreOp: 'store',
				},
			} );

			pass.setBindGroup( GROUP_FRAME, shadow.frameBindGroup );

			for ( let j = 0; j < this._stack.shadowMap.length; j ++ ) {

				this._drawEntity( device, pass, this._stack.shadowMap[ j ], 'shadowMap' );

			}

			pass.end();

		}

	}

	// キューブ6面を撮り直し、roughnessごとのミップを作り直す
	private _renderEnvMap( device: GPUDevice, encoder: GPUCommandEncoder ) {

		const envMap = this._envMap!;

		// forward系マテリアルは group3 を要求する。envMap 自体は視点に依らないので最初のビューのものを貸す。
		// ライトもここから渡るが、directional のシャドウマップはビューごとに描き直すので、前に描いたビューの範囲のものを読む（webgl も同じ）
		const forwardBindGroup = this._views.length > 0 ? this._views[ 0 ].forwardBindGroup : null;

		if ( ! forwardBindGroup ) return;

		envMap.update( this.globalUniforms );

		for ( let i = 0; i < envMap.faceRenders.length; i ++ ) {

			const face = envMap.faceRenders[ i ];

			const pass = encoder.beginRenderPass( {
				label: face.label,
				colorAttachments: [ {
					view: face.view,
					clearValue: { r: 0, g: 0, b: 0, a: 1 },
					loadOp: 'clear',
					storeOp: 'store',
				} ],
				depthStencilAttachment: {
					view: envMap.depthView,
					depthClearValue: 1.0,
					depthLoadOp: 'clear',
					depthStoreOp: 'store',
				},
			} );

			pass.setBindGroup( GROUP_FRAME, face.frameBindGroup );

			// envMapはシーン描画前に撮るため、refractionには前フレームのシーンが入っている
			pass.setBindGroup( GROUP_FORWARD, forwardBindGroup );

			for ( let j = 0; j < this._stack.envMap.length; j ++ ) {

				this._drawEntity( device, pass, this._stack.envMap[ j ], 'envMap' );

			}

			pass.end();

			this._emitPass( face.view, ENVMAP_SIZE, ENVMAP_SIZE, face.label );

		}

		envMap.prefilter( encoder );

		// 累積後のミップ（+X面）をFrameDebuggerへ。ミップ0=鏡面〜ミップ4=最も粗い
		for ( let mip = 0; mip < envMap.mipViews.length; mip ++ ) {

			const size = ENVMAP_SIZE >> mip;

			this._emitPass( envMap.mipViews[ mip ][ 0 ], size, size, `envMap/mip${mip}` );

		}

	}

	// 1パス分の出力を通知する（EditorDraw経由でFrameDebuggerが拾う）
	private _emitPass( view: GPUTextureView | null, width: number, height: number, label: string ) {

		if ( ! import.meta.env.DEV || ! view ) return;

		this.emit( 'drawPass', [ view, width, height, label ] );

	}

	private _renderGBuffer( device: GPUDevice, encoder: GPUCommandEncoder, view: RenderView ) {

		const targets = view.targets;

		const pass = encoder.beginRenderPass( {
			label: 'gBuffer',
			colorAttachments: targets.gBufferViews.map( ( attachment ) => ( {
				view: attachment,
				clearValue: { r: 0, g: 0, b: 0, a: 0 },
				loadOp: 'clear' as const,
				storeOp: 'store' as const,
			} ) ),
			depthStencilAttachment: {
				view: targets.depthView!,
				depthClearValue: 1.0,
				depthLoadOp: 'clear',
				depthStoreOp: 'store',
			},
		} );

		pass.setBindGroup( GROUP_FRAME, view.frameBindGroup! );

		for ( let i = 0; i < this._stack.deferred.length; i ++ ) {

			this._drawEntity( device, pass, this._stack.deferred[ i ], 'deferred' );

		}

		// 不透明の forward は位置・法線・速度だけを先に書き、シェーディング前の SSR・SSAO などに deferred と同じ面として見せる。
		// 先描きも forwardColor を通るので group3 を束縛する。refraction は gBuffer とは別のテクスチャなので読み書きは衝突しない
		pass.setBindGroup( GROUP_FORWARD, view.forwardBindGroup! );

		for ( let i = 0; i < this._stack.forward.length; i ++ ) {

			this._drawEntity( device, pass, this._stack.forward[ i ], 'forwardPrepass' );

		}

		pass.end();

		for ( let i = 0; i < targets.gBufferViews.length; i ++ ) {

			this._emitPass( targets.gBufferViews[ i ], targets.width, targets.height, `gBuffer_${i}` );

		}

	}

	// gBufferを1画素ずつ読んでライティングし、シーンバッファへ書く
	private _renderShading( encoder: GPUCommandEncoder, view: RenderView ) {

		const targets = view.targets;

		const pass = encoder.beginRenderPass( {
			label: 'shading',
			colorAttachments: [
				{
					view: targets.sceneView!,
					clearValue: { r: 0, g: 0, b: 0, a: 1 },
					loadOp: 'clear',
					storeOp: 'store',
				},
				{
					view: targets.diffuseView!,
					clearValue: { r: 0, g: 0, b: 0, a: 1 },
					loadOp: 'clear',
					storeOp: 'store',
				},
			],
		} );

		pass.setPipeline( this._shadingPipeline! );
		pass.setBindGroup( GROUP_FRAME, view.frameBindGroup! );
		pass.setBindGroup( 1, view.gBufferBindGroup! );
		pass.setBindGroup( 2, this._lights!.bindGroup );
		pass.draw( 3 );

		pass.end();

		this._emitPass( targets.sceneView, targets.width, targets.height, 'shading' );

	}

	// シェーディング結果の上へ、gBufferの深度を引き継いで forward のメッシュを重ねる
	private _renderForward( device: GPUDevice, encoder: GPUCommandEncoder, view: RenderView, entities: Entity[], label: string ) {

		const targets = view.targets;

		if ( entities.length === 0 ) return;

		// 描画直前のシーンをrefractionへ写す。forwardマテリアルはこれを背景として読む
		const copyScene = () => {

			encoder.copyTextureToTexture(
				{ texture: targets.scene! },
				{ texture: targets.refraction! },
				[ targets.width, targets.height ]
			);

		};

		// パイプライン側の targets（シーン色 / gBuffer position / velocity）と並びを合わせる
		const beginPass = () => {

			const pass = encoder.beginRenderPass( {
				label: 'forward',
				colorAttachments: [
					{
						view: targets.sceneView!,
						loadOp: 'load',
						storeOp: 'store',
					},
					{
						view: targets.gBufferViews[ 0 ],
						loadOp: 'load',
						storeOp: 'store',
					},
					{
						view: targets.gBufferViews[ 4 ],
						loadOp: 'load',
						storeOp: 'store',
					},
				],
				depthStencilAttachment: {
					view: targets.depthView!,
					depthLoadOp: 'load',
					depthStoreOp: 'store',
				},
			} );

			pass.setBindGroup( GROUP_FRAME, view.frameBindGroup! );
			pass.setBindGroup( GROUP_FORWARD, view.forwardBindGroup! );

			return pass;

		};

		copyScene();

		let pass = beginPass();

		// 最後に写してから forward を描いたか。描いていなければ写し直す必要は無い
		let drawnSinceCopy = false;

		for ( let i = 0; i < entities.length; i ++ ) {

			const entity = entities[ i ];
			const material = getMaterial( entity.getComponent( Mesh )! );

			// 描画中のテクスチャはコピー元にできないので、pass を閉じてから写し、開き直す
			if ( material.readsScene && drawnSinceCopy ) {

				pass.end();
				copyScene();
				pass = beginPass();
				drawnSinceCopy = false;

			}

			this._drawEntity( device, pass, entity, 'forward' );
			drawnSinceCopy = true;

		}

		pass.end();

		this._emitPass( targets.sceneView, targets.width, targets.height, label );

	}

	// スーパーサンプリングの中間バッファの絵を、出力の大きさへ縮めて返す。
	// offscreen のビューは、エディタの重ね描き（出力の大きさ）が深度テストに使う深度も縮める
	private _renderResolve( device: GPUDevice, encoder: GPUCommandEncoder, view: RenderView, source: GPUTextureView ) {

		const targets = view.targets;
		const colorPipeline = this._getResolvePipeline( device, 'color', targets.scale );

		const pass = encoder.beginRenderPass( {
			label: 'resolve',
			colorAttachments: [ {
				view: targets.resolveView!,
				clearValue: { r: 0, g: 0, b: 0, a: 1 },
				loadOp: 'clear',
				storeOp: 'store',
			} ],
		} );

		pass.setPipeline( colorPipeline );
		pass.setBindGroup( 0, device.createBindGroup( {
			label: 'resolve',
			layout: colorPipeline.getBindGroupLayout( 0 ),
			entries: [ { binding: 0, resource: source } ],
		} ) );
		pass.draw( 3 );
		pass.end();

		if ( view.offscreen ) {

			const depthPipeline = this._getResolvePipeline( device, 'depth', targets.scale );

			const depthPass = encoder.beginRenderPass( {
				label: 'resolve/depth',
				colorAttachments: [],
				depthStencilAttachment: {
					view: targets.outputDepthView!,
					depthClearValue: 1,
					depthLoadOp: 'clear',
					depthStoreOp: 'store',
				},
			} );

			depthPass.setPipeline( depthPipeline );
			depthPass.setBindGroup( 0, device.createBindGroup( {
				label: 'resolve/depth',
				layout: depthPipeline.getBindGroupLayout( 0 ),
				entries: [ { binding: 1, resource: targets.depthView! } ],
			} ) );
			depthPass.draw( 3 );
			depthPass.end();

		}

		this._emitPass( targets.resolveView, targets.outputWidth, targets.outputHeight, 'resolve' );

		return targets.resolveView!;

	}

	// 縮小のパイプライン（色 / 深度）を倍率ごとに作り置きする
	private _getResolvePipeline( device: GPUDevice, kind: 'color' | 'depth', scale: number ) {

		const key = `${kind}/${scale}`;

		let pipeline = this._resolvePipelines.get( key );

		if ( pipeline ) return pipeline;

		const module = device.createShaderModule( { label: 'resolve', code: hotResolveWgsl } );
		const constants = { SCALE: scale };

		pipeline = device.createRenderPipeline( {
			label: `resolve/${kind}`,
			layout: 'auto',
			vertex: { module, entryPoint: 'vsMain' },
			fragment: kind === 'color'
				? { module, entryPoint: 'fsColor', constants, targets: [ { format: SCENE_FORMAT } ] }
				: { module, entryPoint: 'fsDepth', constants, targets: [] },
			depthStencil: kind === 'depth' ? { format: DEPTH_FORMAT, depthWriteEnabled: true, depthCompare: 'always' } : undefined,
			primitive: { topology: 'triangle-list' },
		} );

		this._resolvePipelines.set( key, pipeline );

		return pipeline;

	}

	// view の最終出力をキャンバスへ出す。参照先が変わったときだけbind groupを作り直す。
	// offscreen ビューを任意の canvas へ出す EditorDraw からも呼ばれる
	public renderPresent( device: GPUDevice, encoder: GPUCommandEncoder, canvasView: GPUTextureView, view: RenderView ) {

		const source = view.outputView!;

		if ( view.outputBindGroupSource !== source ) {

			view.outputBindGroupSource = source;
			view.outputBindGroup = device.createBindGroup( {
				label: 'scene',
				layout: this._sceneLayout!,
				entries: [ { binding: 0, resource: source } ],
			} );

		}

		const pass = encoder.beginRenderPass( {
			label: 'present',
			colorAttachments: [ {
				view: canvasView,
				clearValue: { r: 0, g: 0, b: 0, a: 1 },
				loadOp: 'clear',
				storeOp: 'store',
			} ],
		} );

		pass.setPipeline( this._presentPipeline! );
		pass.setBindGroup( 0, view.outputBindGroup! );
		pass.draw( 3 );

		pass.end();

	}

	private _resetStack() {

		this._stack.light.length = 0;
		this._stack.shadowMap.length = 0;
		this._stack.deferred.length = 0;
		this._stack.forward.length = 0;
		this._stack.transparent.length = 0;
		this._stack.envMap.length = 0;
		this._sceneCamera = null;

	}

	// entity以下を再帰的に走査してフェーズごとの描画対象へ振り分ける。displayOut なカメラも同じ走査で拾う
	private _collectRenderStack( entity: Entity, parentVisibility: boolean ) {

		const visibility = parentVisibility && entity.visible && ! entity.renderHidden;
		const mesh = entity.getComponent( Mesh );

		if ( mesh && visibility ) {

			const material = getMaterial( mesh );
			const flag = material.visibilityFlag;

			if ( flag.shadowMap ) this._stack.shadowMap.push( entity );
			if ( flag.deferred ) this._stack.deferred.push( entity );
			if ( flag.envMap ) this._stack.envMap.push( entity );

			if ( flag.forward ) {

				if ( material.transparent ) {

					this._stack.transparent.push( entity );

				} else {

					this._stack.forward.push( entity );

				}

			}

		}

		const light = entity.getComponent( Light );

		if ( light && light.enabled && visibility ) {

			this._stack.light.push( entity );

		}

		if ( ! this._sceneCamera ) {

			const cameras = entity.getComponentsByTag<Camera>( 'camera' );

			for ( let i = 0; i < cameras.length; i ++ ) {

				if ( cameras[ i ].displayOut ) this._sceneCamera = entity;

			}

		}

		for ( let i = 0; i < entity.children.length; i ++ ) {

			this._collectRenderStack( entity.children[ i ], visibility );

		}

	}

	private _drawEntity( device: GPUDevice, pass: GPURenderPassEncoder, entity: Entity, phase: DrawPass ) {

		const mesh = entity.getComponent( Mesh )!;
		const material = getMaterial( mesh );

		const materialResource = this._getMaterialResource( device, material );
		const pipeline = materialResource.pipelines.get( phase );

		if ( ! pipeline ) return;

		const geometryBuffer = this._getGeometryBuffer( device, mesh.geometry, material.name );
		const objectResource = this._getObjectResource( device, entity );

		// object

		this._objectUniforms.uModelMatrix.value = entity.matrixWorld;
		this._objectUniforms.uModelMatrixPrev.value = entity.matrixWorldPrev;
		this._normalMatrix.copy( entity.matrixWorld ).inverse().transpose();

		objectResource.binder.update( this._objectUniforms );

		// material（group2 を要さないマテリアルのシャドウパスは group2 なし）

		const useMaterialGroup = materialResource.materialLayout !== null
			&& ( phase !== 'shadowMap' || material.storages.length > 0 || material.hasShadowFragment );

		let materialBindGroup: GPUBindGroup | null = null;

		if ( useMaterialGroup ) {

			materialBindGroup = this._getMaterialBindGroup( device, material, materialResource );

			// storageの実体（GPUCompute）がまだ構築されていない間はスキップ
			if ( ! materialBindGroup ) return;

			materialResource.binder?.update( material.uniforms );

		}

		// draw

		pass.setPipeline( pipeline );
		pass.setBindGroup( GROUP_OBJECT, objectResource.bindGroup );

		if ( materialBindGroup ) {

			pass.setBindGroup( GROUP_MATERIAL, materialBindGroup );

		} else if ( phase === 'forward' || phase === 'envMap' ) {

			// forward系のレイアウトはgroup2が空でも存在するため、空のbind groupで埋める
			pass.setBindGroup( GROUP_MATERIAL, this._emptyMaterialBindGroup! );

		}

		for ( let i = 0; i < geometryBuffer.vertexBuffers.length; i ++ ) {

			pass.setVertexBuffer( i, geometryBuffer.vertexBuffers[ i ] );

		}

		if ( geometryBuffer.indexBuffer ) {

			pass.setIndexBuffer( geometryBuffer.indexBuffer, geometryBuffer.indexFormat );
			pass.drawIndexed( geometryBuffer.drawCount, mesh.instanceCount );

		} else {

			pass.draw( geometryBuffer.drawCount, mesh.instanceCount );

		}

	}

	/*-------------------------------
		Resource
	-------------------------------*/

	// 出力の大きさと倍率にビューの中間バッファを合わせ、参照するbind groupを作り直す
	private _setTargetSize( device: GPUDevice, view: RenderView, width: number, height: number, scale: number ) {

		if ( width < 1 || height < 1 ) return;

		const targets = view.targets;

		if ( targets.outputWidth === width && targets.outputHeight === height && targets.scale === scale ) return;

		targets.setSize( device, width, height, scale );

		this._connectTargets( device, view );

		if ( view.userPostProcess ) {

			view.userPostProcess.setSize( device, width, height );

		}

	}

	// シーンカメラの PostProcessPipeline の宣言から、このビュー専用の実体を組んで返す。宣言の配列が差し替わったときだけ組み直す
	private _fitUserPostProcess( device: GPUDevice, view: RenderView, params: PostProcessPassParam[] | null ) {

		if ( params === view.userPostProcessParams ) return view.userPostProcess;

		if ( view.userPostProcess ) {

			view.userPostProcess.dispose();
			view.userPostProcess = null;

		}

		view.userPostProcessParams = params;

		if ( ! params || params.length === 0 ) return null;

		const passes: PostProcessPass[] = [];

		for ( const param of params ) {

			passes.push( new PostProcessPass( param, this._passResolution, this._passPixelSize ) );

		}

		const chain = new PostProcessChain( device, this._uniformLayout!, passes );

		chain.setSize( device, view.targets.outputWidth, view.targets.outputHeight );

		view.userPostProcess = chain;

		return chain;

	}

	// ビューの中間バッファを参照するパイプラインを繋ぎ、bind groupを作り直す
	private _connectTargets( device: GPUDevice, view: RenderView ) {

		const pipeline = view.pipeline!;
		const targets = view.targets;

		pipeline.setSize( device, targets.width, targets.height );
		pipeline.setGBuffer(
			targets.gBufferViews[ 0 ],
			targets.gBufferViews[ 1 ],
			targets.gBufferViews[ 2 ],
			targets.gBufferViews[ 4 ]
		);
		pipeline.setScene( targets.sceneView!, targets.diffuseView!, targets.prevSceneView! );

		this._createGBufferBindGroup( device, view );

		// envMap面パスもこのbind groupを共有するが、そこで描画するのはソースキューブで
		// 読むのは事前フィルタ済み本体なので、読み書きの衝突は起きない。
		// ライトとシャドウマップは Lights の1組を全ビューで指す（シャドウマップは描くパスと読むパスが別なので衝突しない）
		view.forwardBindGroup = device.createBindGroup( {
			label: 'forward',
			layout: this._forwardLayout!,
			entries: [
				{ binding: 0, resource: targets.refractionView! },
				{ binding: 1, resource: this._refractionSampler! },
				{ binding: 2, resource: this._envMap!.view },
				{ binding: 3, resource: this._envMap!.sampler },
				...this._lights!.bindGroupEntries( FORWARD_LIGHT_BINDING ),
			],
		} );

		// 画面へ出す元は毎フレーム決まるので、ここでは無効化だけしておく
		view.outputView = null;

	}

	// シェーディングが読む入力をまとめたbind group。
	// SSR はピンポンの描画先を読むので、参照先がフレームごとに変わる
	private _createGBufferBindGroup( device: GPUDevice, view: RenderView ) {

		const pipeline = view.pipeline!;

		view.gBufferSsrView = pipeline.ssrView;

		view.gBufferBindGroup = device.createBindGroup( {
			label: 'gBuffer',
			layout: this._gBufferLayout!,
			entries: [
				...view.targets.gBufferViews.map( ( resource, binding ) => ( { binding, resource } ) ),
				{ binding: ENVMAP_BINDING, resource: this._envMap!.view },
				{ binding: ENVMAP_SAMPLER_BINDING, resource: this._envMap!.sampler },
				{ binding: SSAO_BINDING, resource: pipeline.ssaoView! },
				{ binding: LIGHTSHAFT_BINDING, resource: pipeline.lightShaftView! },
				{ binding: SSR_BINDING, resource: view.gBufferSsrView! },
			],
		} );

	}

	// マテリアルのWGSLからフェーズごとのパイプラインとbind groupを作る（初回描画時に一度だけ）
	private _getMaterialResource( device: GPUDevice, material: Material ): MaterialResource {

		let resource = this._materialResources.get( material );

		if ( resource ) return resource;

		const layout = this._uniformLayout!;
		const module = device.createShaderModule( { label: material.name, code: material.shaderSource } );

		const hasUniforms = material.fields.length > 0;
		const storages = material.storages;
		const textures = material.textures;
		const binder = hasUniforms ? new UniformBinder( device, material.fields, material.name ) : null;

		// storageかテクスチャを持つマテリアルは group2 が専用レイアウトになる
		let materialLayout: GPUBindGroupLayout | null = null;

		if ( storages.length > 0 || textures.length > 0 ) {

			materialLayout = device.createBindGroupLayout( {
				label: material.name,
				entries: [
					...( hasUniforms ? [ {
						binding: 0,
						visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
						buffer: { type: 'uniform' as const },
					} ] : [] ),
					...storages.map( ( _, i ) => ( {
						binding: i + 1,
						visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
						buffer: { type: 'read-only-storage' as const },
					} ) ),
					...textures.flatMap( ( _, i ) => [
						{
							binding: materialTextureBinding( storages.length, i ),
							visibility: GPUShaderStage.FRAGMENT,
							texture: { sampleType: 'float' as const },
						},
						{
							binding: materialTextureBinding( storages.length, i ) + 1,
							visibility: GPUShaderStage.FRAGMENT,
							sampler: { type: 'filtering' as const },
						},
					] ),
				],
			} );

		} else if ( hasUniforms ) {

			materialLayout = layout;

		}

		const objectLayouts = materialLayout ? [ layout, layout, materialLayout ] : [ layout, layout ];

		// storageを読むマテリアルと、fsShadowを持つマテリアルは、シャドウパスにも group2 が要る
		const shadowLayouts = storages.length > 0 || material.hasShadowFragment ? objectLayouts : [ layout, layout ];

		// fsForwardを使うパイプラインは group3 にrefraction・PMREM環境マップ・ライトとシャドウマップが入る。
		// ライトを使わないマテリアルにも同じレイアウトを付ける（明示したレイアウトはシェーダーが使わない束縛を含んでよい）。
		// group2が無いマテリアルでもgroup3の位置がずれないよう、空レイアウトで埋める
		const forwardLayouts = [ layout, layout, materialLayout || this._emptyMaterialLayout!, this._forwardLayout! ];

		const primitive: GPUPrimitiveState = {
			topology: material.drawType === 'LINES' ? 'line-list' : 'triangle-list',
			cullMode: material.cullFace ? 'back' : 'none',
		};

		const vertex: GPUVertexState = { module, entryPoint: 'vsMain', buffers: VERTEX_BUFFER_LAYOUT };

		const flag = material.visibilityFlag;
		const opaqueForward = flag.forward && ! material.transparent;

		// 不透明の forward は gBuffer の段で位置・法線・速度を書き終えているので、forward では色だけを上書きする。
		// 透明は writeGBuffer なら自分の奥行き・動きで DoF・モーションブラーに乗るよう position / velocity を書く
		let forwardGBufferWriteMask = 0;

		if ( material.transparent && material.writeGBuffer ) {

			forwardGBufferWriteMask = GPUColorWrite.ALL;

		}

		const forwardColorTarget: GPUColorTargetState = { format: SCENE_FORMAT };

		if ( material.transparent ) {

			forwardColorTarget.blend = {
				color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' },
				alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
			};

		}

		const prepassTargets: GPUColorTargetState[] = [];

		for ( const attachment of GBUFFER_ATTACHMENTS ) {

			let writeMask = 0;

			if ( FORWARD_PREPASS_ATTACHMENTS.indexOf( attachment.name ) > - 1 ) {

				writeMask = GPUColorWrite.ALL;

			}

			prepassTargets.push( { format: attachment.format, writeMask } );

		}

		// 不透明の forward は gBuffer の段で書いた深度と同じ面を描くので、同じ深度で通す
		let forwardDepthCompare: GPUCompareFunction = 'always';

		if ( material.depthTest ) {

			forwardDepthCompare = material.transparent ? 'less' : 'less-equal';

		}

		resource = {
			pipelines: new Map<DrawPass, GPURenderPipeline | null>( [
				// シャドウは深度だけを書くのでfragment stageを持たない。
				// fsShadow を定義したマテリアルだけ、色を持たないfragment stageで深度を書き直す
				[ 'shadowMap', flag.shadowMap ? device.createRenderPipeline( {
					label: `${material.name}/shadowMap`,
					layout: device.createPipelineLayout( { bindGroupLayouts: shadowLayouts } ),
					vertex,
					fragment: material.hasShadowFragment ? { module, entryPoint: 'fsShadow', targets: [] } : undefined,
					primitive: { ...primitive, cullMode: 'none' },
					depthStencil: {
						format: SHADOW_FORMAT,
						depthWriteEnabled: true,
						depthCompare: 'less',
						// 傾いた面ほど深く押し込む。定数ぶんのバイアスはシェーダー側で足す。
						// ラスタライズ後の深度を上書きする fsShadow にはこの傾き補正は効かず、
						// shadow.wgsl の定数バイアスだけが自己遮蔽よけになる
						depthBiasSlopeScale: 2.0,
					},
				} ) : null ],
				[ 'deferred', flag.deferred ? device.createRenderPipeline( {
					label: `${material.name}/deferred`,
					layout: device.createPipelineLayout( { bindGroupLayouts: objectLayouts } ),
					vertex,
					fragment: { module, entryPoint: 'fsDeferred', targets: GBUFFER_TARGETS },
					primitive,
					depthStencil: {
						format: DEPTH_FORMAT,
						depthWriteEnabled: material.depthWrite,
						depthCompare: material.depthTest ? 'less' : 'always',
					},
				} ) : null ],
				// キューブ面はY反転投影で描くためワインディングが裏返る。カリングは無効にする
				[ 'envMap', flag.envMap ? device.createRenderPipeline( {
					label: `${material.name}/envMap`,
					layout: device.createPipelineLayout( { bindGroupLayouts: forwardLayouts } ),
					vertex,
					fragment: { module, entryPoint: 'fsForward', targets: [ { format: ENVMAP_FORMAT } ] },
					primitive: { ...primitive, cullMode: 'none' },
					depthStencil: {
						format: DEPTH_FORMAT,
						depthWriteEnabled: material.depthWrite,
						depthCompare: material.depthTest ? 'less' : 'always',
					},
				} ) : null ],
				// gBuffer の段で描くので、gBuffer のアタッチメントと並びを揃え、書かないものは writeMask を 0 にする
				[ 'forwardPrepass', opaqueForward ? device.createRenderPipeline( {
					label: `${material.name}/forwardPrepass`,
					// forwardColor を通すので forward と同じく group3 が要る
					layout: device.createPipelineLayout( { bindGroupLayouts: forwardLayouts } ),
					vertex,
					fragment: { module, entryPoint: 'fsForwardPrepass', targets: prepassTargets },
					primitive,
					depthStencil: {
						format: DEPTH_FORMAT,
						depthWriteEnabled: material.depthWrite,
						depthCompare: material.depthTest ? 'less' : 'always',
					},
				} ) : null ],
				[ 'forward', flag.forward ? device.createRenderPipeline( {
					label: `${material.name}/forward`,
					layout: device.createPipelineLayout( { bindGroupLayouts: forwardLayouts } ),
					vertex,
					fragment: {
						module,
						entryPoint: 'fsForwardMrt',
						// 描画先は シーン色 / gBuffer の position / velocity の3枚。
						// 位置と速度は混ぜても意味がないのでブレンドせず上書きする
						targets: [
							forwardColorTarget,
							{ format: GBUFFER_ATTACHMENTS[ 0 ].format, writeMask: forwardGBufferWriteMask },
							{ format: GBUFFER_ATTACHMENTS[ 4 ].format, writeMask: forwardGBufferWriteMask },
						],
					},
					primitive,
					depthStencil: {
						format: DEPTH_FORMAT,
						depthWriteEnabled: material.depthWrite,
						depthCompare: forwardDepthCompare,
					},
				} ) : null ],
			] ),
			binder,
			materialLayout,
			bindGroups: new Map(),
			textureViews: textures.map( () => null ),
		};

		this._materialResources.set( material, resource );

		return resource;

	}

	// group2 のbind group。storageの読み側は毎フレーム入れ替わるため、パリティの組をキーに遅延生成する
	private _getMaterialBindGroup( device: GPUDevice, material: Material, resource: MaterialResource ): GPUBindGroup | null {

		if ( ! resource.materialLayout ) return null;

		const storages = material.storages;
		const textures = material.textures;

		let key = 0;

		for ( let i = 0; i < storages.length; i ++ ) {

			// computeが一度も走っていない間は描画をスキップする
			if ( ! storages[ i ].source.buffers ) return null;

			key |= storages[ i ].source.readIndex << i;

		}

		for ( let i = 0; i < textures.length; i ++ ) {

			const source = textures[ i ].source;

			// テクスチャの実体ができるまで描画をスキップする
			if ( ! source.view || ! source.sampler ) return null;

			// 実体が差し替わっていたら（再ビルド等）bind groupを作り直す
			if ( resource.textureViews[ i ] !== source.view ) {

				resource.textureViews[ i ] = source.view;
				resource.bindGroups.clear();

			}

		}

		let bindGroup = resource.bindGroups.get( key );

		if ( ! bindGroup ) {

			bindGroup = device.createBindGroup( {
				label: material.name,
				layout: resource.materialLayout,
				entries: [
					...( resource.binder ? [ { binding: 0, resource: { buffer: resource.binder.buffer } } ] : [] ),
					...storages.map( ( s, i ) => ( {
						binding: i + 1,
						resource: { buffer: s.source.buffers![ s.source.readIndex ] },
					} ) ),
					...textures.flatMap( ( t, i ) => [
						{ binding: materialTextureBinding( storages.length, i ), resource: t.source.view! },
						{ binding: materialTextureBinding( storages.length, i ) + 1, resource: t.source.sampler! },
					] ),
				],
			} );

			resource.bindGroups.set( key, bindGroup );

		}

		return bindGroup;

	}

	// 描画対象ごとのuniform buffer。同一フレーム内で書き分けるためエンティティ単位で持つ
	private _getObjectResource( device: GPUDevice, entity: Entity ): ObjectResource {

		let resource = this._objectResources.get( entity );

		if ( resource ) return resource;

		const binder = new UniformBinder( device, OBJECT_FIELDS, entity.name || 'object' );

		resource = {
			binder,
			bindGroup: device.createBindGroup( {
				label: entity.name || 'object',
				layout: this._uniformLayout!,
				entries: [ { binding: 0, resource: { buffer: binder.buffer } } ],
			} ),
		};

		this._objectResources.set( entity, resource );

		return resource;

	}

	private _getGeometryBuffer( device: GPUDevice, geometry: Geometry, label: string ) {

		let buffer = this._geometryBuffers.get( geometry );

		if ( ! buffer ) {

			buffer = new GeometryBuffer( device, geometry, label );

			this._geometryBuffers.set( geometry, buffer );

		}

		return buffer;

	}

	/*-------------------------------
		Editor API

		EditorDraw が使う口。エディタの重ね描きは、ビューの最終出力（outputView）へ描き、
		drawToCanvas（renderPresent）で出し直す形にしている。
	-------------------------------*/

	public get device() {

		return this._device;

	}

	public get context() {

		return this._context;

	}

	public get canvasFormat() {

		return this._canvasFormat;

	}

	public get uniformLayout() {

		return this._uniformLayout;

	}

	// エディタ用にエンティティ列を任意ターゲットへ描く
	public renderEditorEntities( param: {
		// カメラ行列と group3（refraction・環境マップ・ライト）はこのビューのものを使う
		view: RenderView;
		entities: Entity[];
		colorView: GPUTextureView;
		format: GPUTextureFormat;
		depthView: GPUTextureView | null;
		clear: boolean;
		// 省略時は各エンティティ自身のマテリアルで描く（gizmo / helper はこちら）
		material: Material | null;
		depthCompare: 'less' | 'lequal';
	} ) {

		const device = this._device;
		const frameBindGroup = param.view.frameBindGroup;
		const forwardBindGroup = param.view.forwardBindGroup;

		if ( ! device || ! frameBindGroup || ! forwardBindGroup ) return;

		const encoder = device.createCommandEncoder();

		const pass = encoder.beginRenderPass( {
			label: 'editor',
			colorAttachments: [ {
				view: param.colorView,
				clearValue: { r: 0, g: 0, b: 0, a: 0 },
				loadOp: param.clear ? 'clear' : 'load',
				storeOp: 'store',
			} ],
			depthStencilAttachment: param.depthView ? {
				view: param.depthView,
				depthLoadOp: 'load',
				depthStoreOp: 'store',
			} : undefined,
		} );

		pass.setBindGroup( GROUP_FRAME, frameBindGroup );
		pass.setBindGroup( GROUP_FORWARD, forwardBindGroup );

		for ( let i = 0; i < param.entities.length; i ++ ) {

			const entity = param.entities[ i ];
			const mesh = entity.getComponent( Mesh );

			if ( ! mesh || ! mesh.geometry ) continue;

			const material = param.material || ( mesh.material as Material | null );

			if ( ! material ) continue;

			const pipeline = this._getEditorPipeline( device, material, param.format, !! param.depthView, param.depthCompare );

			this._drawEditorEntity( device, pass, entity, mesh, material, pipeline );

		}

		pass.end();

		device.queue.submit( [ encoder.finish() ] );

	}

	// エディタ用マテリアルのパイプライン。ターゲット書式と深度比較の組み合わせごとに作る
	private _getEditorPipeline( device: GPUDevice, material: Material, format: GPUTextureFormat, useDepth: boolean, depthCompare: 'less' | 'lequal' ) {

		const key = `${format}/${useDepth}/${depthCompare}`;

		let byKey = this._editorPipelines.get( material );

		if ( ! byKey ) {

			byKey = new Map();
			this._editorPipelines.set( material, byKey );

		}

		let pipeline = byKey.get( key );

		if ( pipeline ) return pipeline;

		const layout = this._uniformLayout!;
		const materialLayout = this._getMaterialResource( device, material ).materialLayout;
		const module = device.createShaderModule( { label: material.name, code: material.shaderSource } );

		pipeline = device.createRenderPipeline( {
			label: `editor/${material.name}`,
			layout: device.createPipelineLayout( {
				// fsForwardで描くため、forwardパイプラインと同じgroup構成にする
				bindGroupLayouts: [ layout, layout, materialLayout || this._emptyMaterialLayout!, this._forwardLayout! ],
			} ),
			vertex: { module, entryPoint: 'vsMain', buffers: VERTEX_BUFFER_LAYOUT },
			fragment: {
				module,
				entryPoint: 'fsForward',
				// forwardと同じ合成にしておく。単色で塗るgizmo / helperはアルファ1.0なので上書きと同じ結果になる
				targets: [ {
					format,
					blend: {
						color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' },
						alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
					},
				} ],
			},
			primitive: {
				topology: material.drawType === 'LINES' ? 'line-list' : 'triangle-list',
				cullMode: 'none',
			},
			depthStencil: useDepth ? {
				format: DEPTH_FORMAT,
				depthWriteEnabled: material.depthWrite,
				depthCompare: material.depthTest ? ( depthCompare === 'lequal' ? 'less-equal' : 'less' ) : 'always',
			} : undefined,
		} );

		byKey.set( key, pipeline );

		return pipeline;

	}

	private _drawEditorEntity( device: GPUDevice, pass: GPURenderPassEncoder, entity: Entity, mesh: Mesh, material: Material, pipeline: GPURenderPipeline ) {

		const geometryBuffer = this._getGeometryBuffer( device, mesh.geometry, material.name );
		const objectResource = this._getObjectResource( device, entity );
		const materialResource = this._getMaterialResource( device, material );

		const materialBindGroup = this._getMaterialBindGroup( device, material, materialResource );

		if ( materialResource.materialLayout && ! materialBindGroup ) return;

		this._objectUniforms.uModelMatrix.value = entity.matrixWorld;
		this._objectUniforms.uModelMatrixPrev.value = entity.matrixWorldPrev;
		this._normalMatrix.copy( entity.matrixWorld ).inverse().transpose();

		objectResource.binder.update( this._objectUniforms );

		pass.setPipeline( pipeline );
		pass.setBindGroup( GROUP_OBJECT, objectResource.bindGroup );

		if ( materialBindGroup ) {

			materialResource.binder?.update( material.uniforms );

			pass.setBindGroup( GROUP_MATERIAL, materialBindGroup );

		} else {

			pass.setBindGroup( GROUP_MATERIAL, this._emptyMaterialBindGroup! );

		}

		for ( let i = 0; i < geometryBuffer.vertexBuffers.length; i ++ ) {

			pass.setVertexBuffer( i, geometryBuffer.vertexBuffers[ i ] );

		}

		if ( geometryBuffer.indexBuffer ) {

			pass.setIndexBuffer( geometryBuffer.indexBuffer, geometryBuffer.indexFormat );
			pass.drawIndexed( geometryBuffer.drawCount, mesh.instanceCount );

		} else {

			pass.draw( geometryBuffer.drawCount, mesh.instanceCount );

		}

	}

	/*-------------------------------
		Engine API
	-------------------------------*/

	public resize( resolution: MTP.Vector ) {

		this.resolution.copy( resolution );

	}

	public applyPipelineConfig( config: PipelineConfig ) {

		Object.assign( this.pipelineConfig, config );

		for ( let i = 0; i < this._views.length; i ++ ) {

			this._views[ i ].applyPipelineConfig();

		}

	}

	// シーンを丸ごと捨てる前提なので、生き残るオブジェクト（空・ギズモ等）の分も含めて
	// キャッシュを全部解放する。次の描画時に _get〜Resource で作り直される。
	// 空は値を書き戻すのではなく作り直す。既定値が Sky のコンストラクタ一箇所に集まり、
	// シーン側のコンポーネントが差し替えたマテリアルも一緒に外れる
	public reset() {

		this.sky.entity.disposeRecursive();
		this.sky = new Sky( this._engine );
		this.applyPipelineConfig( createDefaultPipelineConfig() );

		this._materialResources.forEach( ( resource ) => resource.binder?.dispose() );
		this._materialResources.clear();

		this._objectResources.forEach( ( resource ) => resource.binder.dispose() );
		this._objectResources.clear();

		this._geometryBuffers.forEach( ( buffer ) => buffer.dispose() );
		this._geometryBuffers.clear();

		// 読み直したシーンで同じエラーが出たときにも出るように
		this._reportedErrors.clear();

	}

	// パイプラインは初回描画時に作られるため、事前コンパイルは行わない
	public compileShaders() {

		return Promise.resolve();

	}

}

// WebGPUバックエンドを前提にしたEngineContract型。コンポーネントからは `engine as GPUEngine` で参照する
export type GPUEngine = EngineContract<Renderer>;

// canvasとWebGPUコンテキストを用意してWebGPUレンダラーを組み立てる（@or-rendererの供給口）
export const createRenderer = ( engine: EngineContract ): Renderer => new Renderer( document.createElement( 'canvas' ), engine );
