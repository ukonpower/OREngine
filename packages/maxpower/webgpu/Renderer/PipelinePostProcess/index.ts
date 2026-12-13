import * as BSP from 'basepower';
import * as MTP from 'mathpower';

import { TONE_MAP_TYPES } from '../../../core/Contracts/RenderViewContract';
import { isTimeCodeStep } from '../../../core/utils/TimeJump';
import { PostProcessChain, PostProcessPass } from '../../PostProcess';

import {
	buildBloomCompositeWgsl,
	buildGaussBlurWgsl,
	buildLightShaftBlurWgsl,
	buildMotionBlurTileWgsl,
	buildMotionBlurWgsl,
	buildSsaoBlurWgsl,
	buildSsaoWgsl,
} from './shaders';
import bloomBrightWgsl from './shaders/bloomBright.wgsl';
import colorCollectionWgsl from './shaders/colorCollection.wgsl';
import dofBlurWgsl from './shaders/dofBlur.wgsl';
import dofBokehWgsl from './shaders/dofBokeh.wgsl';
import dofCocWgsl from './shaders/dofCoc.wgsl';
import dofCompositeWgsl from './shaders/dofComposite.wgsl';
import exposureWgsl from './shaders/exposure.wgsl';
import fxaaWgsl from './shaders/fxaa.wgsl';
import lightShaftWgsl from './shaders/lightShaft.wgsl';
import luminanceReduceWgsl from './shaders/luminanceReduce.wgsl';
import motionBlurNeighborWgsl from './shaders/motionBlurNeighbor.wgsl';
import ssrWgsl from './shaders/ssr.wgsl';
import ssrTemporalWgsl from './shaders/ssrTemporal.wgsl';


import type { Camera } from '../../../core/Components/Camera';
import type { PipelineConfig } from '../../../core/Contracts/RenderViewContract';
import type { EntityUpdateEvent } from '../../../core/Entity';
import type { PostProcessPassParam } from '../../PostProcess';

type PassCallback = ( pass: PostProcessPass ) => void;

/*-------------------------------
	レンダラーが持つポストプロセス

	webgl側の DeferredRenderer（シェーディング以外）と PipelinePostProcess をまとめたもの。

	シェーディングの前に走る系統（lightShaft・SSAO・SSR）と、
	forwardのあとに走る系統（露出・DoF・モーションブラー・ブルーム・トーンマップ・FXAA）に分かれる。
	SSR はシェーディングが環境マップの鏡面反射と混ぜるので前に置き、前フレームのシーンを引く。
	作風の処理（レンズ歪み・色収差など）は持たず、プロジェクトがカメラの PostProcessPipeline で足す。

	SSAO / lightShaft / SSR は前フレームの結果と混ぜて均す設計なので、
	webgl と同じく描画先を2枚持つピンポン方式で移植している。
-------------------------------*/

const BLOOM_LEVELS = 4;
const BLOOM_BLUR_SAMPLES = 8;
const SSAO_BLUR_SAMPLES = 8;
const LIGHT_SHAFT_BLUR_SAMPLES = 6;
const MOTION_BLUR_TILE = 16;

// DoF の最大 CoC（画面高さに対する比）。webgl 側の PipelinePostProcess と一致させる。
// KinoBokeh の CalculateMaxCoCRadius は半径を 14px（経験式 kernelSize * 4 + 6 に dofBokeh.wgsl の 43 サンプル = KERNEL_LARGE を入れた値）÷ 画面高さで決めるが、
// それだと描画解像度を下げるほどボケが画面に対して大きくなる。高さ 1080 のときの比で固定して解像度に依存させない。
// 1080 より高い解像度ではサンプル同士のピクセル間隔が広がり、ボケに粒が出やすくなる
const DOF_MAX_COC = 14 / 1080;

// 自動露出の測光で、シーンを 1/4 ずつ縮める段数。webgl 側の PipelinePostProcess と一致させる
const LUMINANCE_LEVELS = 3;

// lightShaft と SSAO のジッタの巡回周期。蓄積されるフレーム数（lightShaft.wgsl / ssao.wgsl の 1 / TEMPORAL_BLEND）より十分長ければよい。
// webgl 側 DeferredRenderer の LIGHT_SHAFT_JITTER_CYCLE と一致させる
const LIGHT_SHAFT_JITTER_CYCLE = 64;

// rgba32float のgBufferはfilteringサンプラーで引けない
const NEAREST = ( name: string ) => ( { name, filterable: false } );


export class PipelinePostProcess {

	// シェーディングが読むテクスチャ
	public get ssaoView() {

		return this._ssaoBlurV.targetView;

	}

	public get lightShaftView() {

		return this._lightShaftBlurV.targetView;

	}

	// 時間方向の蓄積がピンポンなので、参照先はフレームごとに入れ替わる
	public get ssrView() {

		return this._ssrTemporal.targetView;

	}

	private _lightShaft: PostProcessPass;
	private _lightShaftBlurH: PostProcessPass;
	private _lightShaftBlurV: PostProcessPass;
	private _ssao: PostProcessPass;
	private _ssaoBlurH: PostProcessPass;
	private _ssaoBlurV: PostProcessPass;

	private _ssr: PostProcessPass;
	private _ssrTemporal: PostProcessPass;

	private _dofCoc: PostProcessPass;
	private _dofBokeh: PostProcessPass;
	private _dofBlur: PostProcessPass;
	private _dofComposite: PostProcessPass;
	private _motionBlurTile: PostProcessPass;
	private _motionBlurNeighbor: PostProcessPass;
	private _motionBlur: PostProcessPass;

	private _luminancePasses: PostProcessPass[];
	private _exposure: PostProcessPass;
	// このビューで前に描いたときのタイムラインの時刻。続けて進んだときだけ露出を寄せる
	private _prevTimeCode: number | undefined;
	private _colorCollection: PostProcessPass;
	private _bright: PostProcessPass;
	private _bloomLevels: PostProcessPass[];
	private _composite: PostProcessPass;

	private _deferredChain: PostProcessChain;
	private _screenChain: PostProcessChain;
	private _bloomChain: PostProcessChain;
	private _finishChain: PostProcessChain;

	private _dofParams: MTP.Vector;

	constructor( device: GPUDevice, frameLayout: GPUBindGroupLayout, lightLayout: GPUBindGroupLayout, resolution: MTP.Vector, pixelSize: MTP.Vector ) {

		const pass = ( param: PostProcessPassParam ) => new PostProcessPass( param, resolution, pixelSize );

		this._dofParams = new MTP.Vector( 10, 0.05, 20, 0.05 );

		/*-------------------------------
			シェーディングの前
		-------------------------------*/

		// ぼかしの入力はチェーン経由で受け取る（ピンポンで毎フレーム入れ替わる描画先を
		// 名指しで繋ぐと1フレームずれるため）
		this._lightShaft = pass( {
			name: 'lightShaft',
			wgsl: lightShaftWgsl,
			inputs: [ NEAREST( 'uGbufferPos' ) ],
			uniforms: {
				uIntensity: { value: 1, type: '1f' },
				uFrame: { value: 0, type: '1f' },
			},
			pingPong: 'uLightShaftBackBuffer',
			lights: lightLayout,
			resolutionRatio: 0.5,
		} );

		this._lightShaftBlurH = pass( {
			name: 'lightShaft/blur/h',
			wgsl: buildLightShaftBlurWgsl( LIGHT_SHAFT_BLUR_SAMPLES, false ),
			inputs: [ 'uBackBuffer0', NEAREST( 'uGbufferPos' ) ],
			resolutionRatio: 0.5,
		} );

		this._lightShaftBlurV = pass( {
			name: 'lightShaft/blur/v',
			wgsl: buildLightShaftBlurWgsl( LIGHT_SHAFT_BLUR_SAMPLES, true ),
			inputs: [ 'uBackBuffer0', NEAREST( 'uGbufferPos' ) ],
			resolutionRatio: 0.5,
			passThrough: true,
		} );

		// 履歴にはビュー空間Zも残して再投影の突き合わせに使うので、8bit ではなく既定の浮動小数点フォーマットにする。
		// ぼかしは本体と同じ解像度で掛ける（等倍で掛けると tap 間隔が半解像度の半分になり、ブロックが残る）
		this._ssao = pass( {
			name: 'ssao',
			wgsl: buildSsaoWgsl(),
			inputs: [ NEAREST( 'uGbufferPos' ), NEAREST( 'uGbufferNormal' ) ],
			uniforms: {
				uIntensity: { value: 1, type: '1f' },
				uFrame: { value: 0, type: '1f' },
			},
			pingPong: 'uSsaoBackBuffer',
			resolutionRatio: 0.5,
		} );

		this._ssaoBlurH = pass( {
			name: 'ssao/blur/h',
			wgsl: buildSsaoBlurWgsl( SSAO_BLUR_SAMPLES, false ),
			inputs: [ 'uBackBuffer0', NEAREST( 'uGbufferPos' ), NEAREST( 'uGbufferNormal' ) ],
			format: 'rgba8unorm',
			resolutionRatio: 0.5,
		} );

		this._ssaoBlurV = pass( {
			name: 'ssao/blur/v',
			wgsl: buildSsaoBlurWgsl( SSAO_BLUR_SAMPLES, true ),
			inputs: [ 'uBackBuffer0', NEAREST( 'uGbufferPos' ), NEAREST( 'uGbufferNormal' ) ],
			format: 'rgba8unorm',
			resolutionRatio: 0.5,
		} );

		// レイマーチ（今フレームだけ）と時間方向の蓄積を分け、蓄積側が今フレームの近傍で履歴をクランプする
		this._ssr = pass( {
			name: 'ssr',
			wgsl: ssrWgsl,
			inputs: [ NEAREST( 'uGbufferPos' ), NEAREST( 'uGbufferNormal' ), NEAREST( 'uVelTex' ), 'uPrevScene' ],
			uniforms: {
				uEnabled: { value: 1, type: '1f' },
			},
			resolutionRatio: 0.5,
			passThrough: true,
		} );

		this._ssrTemporal = pass( {
			name: 'ssr/temporal',
			wgsl: ssrTemporalWgsl,
			inputs: [ 'uSSRCurrent', NEAREST( 'uGbufferPos' ), NEAREST( 'uVelTex' ) ],
			pingPong: 'uSSRBackBuffer',
			resolutionRatio: 0.5,
			passThrough: true,
		} );

		this._deferredChain = new PostProcessChain( device, frameLayout, [
			this._lightShaft,
			this._lightShaftBlurH,
			this._lightShaftBlurV,
			this._ssao,
			this._ssaoBlurH,
			this._ssaoBlurV,
			this._ssr,
			this._ssrTemporal,
		] );

		/*-------------------------------
			スクリーンスペース（露出 / DoF / モーションブラー）
		-------------------------------*/

		// 自動露出の測光。シーンの HDR（ブルームの抽出と同じ入力）の log2 輝度を 1/4 ずつ縮める
		this._luminancePasses = [];

		for ( let i = 0; i < LUMINANCE_LEVELS; i ++ ) {

			this._luminancePasses.push( pass( {
				name: `luminance/${i}`,
				wgsl: luminanceReduceWgsl,
				inputs: [ 'uSrc' ],
				uniforms: { uLuminance: { value: i === 0 ? 1 : 0, type: '1f' } },
				resolutionRatio: Math.pow( 4, - ( i + 1 ) ),
				passThrough: true,
				enabled: false,
			} ) );

		}

		// 露出の倍率（1x1）。ブルームの抽出と colorCollection が読むので、forward のあとの先頭で書く。
		// 前フレームの EV から寄せるので、描画先を2枚持って入れ替える。
		// EV は 32bit で持つ（16bit だと目標の近くで1フレームの変化が丸めで消え、寄り切らずに止まる）
		this._exposure = pass( {
			name: 'exposure',
			wgsl: exposureWgsl,
			inputs: [ 'uLuminanceTex' ],
			uniforms: {
				uExposure: { value: 1, type: '1f' },
				uAutoExposure: { value: new MTP.Vector( - 1, - 6, 6, 0 ), type: '4fv' },
				uAutoExposureSpeed: { value: new MTP.Vector( 3, 1 ), type: '2fv' },
			},
			pingPong: NEAREST( 'uExposureHistory' ),
			format: 'rgba32float',
			fixedSize: [ 1, 1 ],
			passThrough: true,
		} );

		this._prevTimeCode = undefined;

		const dofUniforms: BSP.Uniforms = { uParams: { value: this._dofParams, type: '4fv' } };

		this._dofCoc = pass( {
			name: 'dof/coc',
			wgsl: dofCocWgsl,
			inputs: [ 'uBackBuffer0', NEAREST( 'uGbufferPos' ) ],
			uniforms: dofUniforms,
			resolutionRatio: 0.5,
			passThrough: true,
		} );

		this._dofBokeh = pass( {
			name: 'dof/bokeh',
			wgsl: dofBokehWgsl,
			inputs: [ 'uCocTex' ],
			uniforms: dofUniforms,
			resolutionRatio: 0.5,
			passThrough: true,
		} );

		this._dofBlur = pass( {
			name: 'dof/blur',
			wgsl: dofBlurWgsl,
			inputs: [ 'uBokeTex' ],
			resolutionRatio: 0.5,
			passThrough: true,
		} );

		this._dofComposite = pass( {
			name: 'dof/composite',
			wgsl: dofCompositeWgsl,
			inputs: [ 'uBackBuffer0', 'uBokeTex' ],
		} );

		this._motionBlurTile = pass( {
			name: 'motionBlur/tile',
			wgsl: buildMotionBlurTileWgsl( MOTION_BLUR_TILE ),
			inputs: [ NEAREST( 'uVelTex' ) ],
			resolutionRatio: 1 / MOTION_BLUR_TILE,
			passThrough: true,
		} );

		this._motionBlurNeighbor = pass( {
			name: 'motionBlur/neighbor',
			wgsl: motionBlurNeighborWgsl,
			inputs: [ 'uVelTex' ],
			resolutionRatio: 1 / MOTION_BLUR_TILE,
			passThrough: true,
		} );

		this._motionBlur = pass( {
			name: 'motionBlur',
			wgsl: buildMotionBlurWgsl( MOTION_BLUR_TILE ),
			inputs: [ 'uBackBuffer0', NEAREST( 'uVelTex' ), 'uVelNeighborTex', NEAREST( 'uGbufferPos' ) ],
			uniforms: { uPower: { value: 1.0, type: '1f' } },
		} );

		this._screenChain = new PostProcessChain( device, frameLayout, [
			...this._luminancePasses,
			this._exposure,
			this._dofCoc,
			this._dofBokeh,
			this._dofBlur,
			this._dofComposite,
			this._motionBlurTile,
			this._motionBlurNeighbor,
			this._motionBlur,
		] );

		/*-------------------------------
			ブルーム
		-------------------------------*/

		// 輝度の抽出元は DoF などを掛ける前のHDRシーン（webgl側も shadingBuffer から抽出している）
		this._bright = pass( {
			name: 'bloom/bright',
			wgsl: bloomBrightWgsl,
			inputs: [ 'uSceneHdr', NEAREST( 'uExposureTex' ) ],
			uniforms: {
				uThreshold: { value: 1.0, type: '1f' },
				uBrightness: { value: 0.1, type: '1f' },
			},
			resolutionRatio: 0.5,
		} );

		const bloomPasses: PostProcessPass[] = [ this._bright ];

		this._bloomLevels = [];

		for ( let i = 0; i < BLOOM_LEVELS; i ++ ) {

			const ratio = 0.5 / Math.pow( 2, i );
			const uniforms: BSP.Uniforms = { uBlurRange: { value: 2.0, type: '1f' } };

			const vertical = pass( {
				name: `bloom/blur/${i}/v`,
				wgsl: buildGaussBlurWgsl( BLOOM_BLUR_SAMPLES, true ),
				uniforms,
				resolutionRatio: ratio,
			} );

			const horizontal = pass( {
				name: `bloom/blur/${i}/h`,
				wgsl: buildGaussBlurWgsl( BLOOM_BLUR_SAMPLES, false ),
				uniforms,
				resolutionRatio: ratio,
			} );

			bloomPasses.push( vertical, horizontal );

			// 合成で足すのは各段の横ぼかし結果
			this._bloomLevels.push( horizontal );

		}

		this._bloomChain = new PostProcessChain( device, frameLayout, bloomPasses );

		/*-------------------------------
			仕上げ
		-------------------------------*/

		this._composite = pass( {
			name: 'bloom/composite',
			wgsl: buildBloomCompositeWgsl( BLOOM_LEVELS ),
			inputs: [ 'uBackBuffer0', ...this._bloomLevels.map( ( _, i ) => `uBloom${i}` ) ],
		} );

		// トーンマップを切っても露出と linear→sRGB は掛けるので、パスは常に走らせて uToneMapType で式を切り替える
		this._colorCollection = pass( {
			name: 'colorCollection',
			wgsl: colorCollectionWgsl,
			inputs: [ 'uBackBuffer0', NEAREST( 'uExposureTex' ) ],
			uniforms: { uToneMapType: { value: 1, type: '1f' } },
		} );

		// webgl側 PipelinePostProcess の末尾と同じ並び。ブルーム合成までが HDR で、FXAA は sRGB の LDR に掛ける
		this._finishChain = new PostProcessChain( device, frameLayout, [
			this._composite,
			this._colorCollection,
			pass( { name: 'fxaa', wgsl: fxaaWgsl } ),
		] );

	}

	public setSize( device: GPUDevice, width: number, height: number ) {

		this._deferredChain.setSize( device, width, height );
		this._screenChain.setSize( device, width, height );
		this._bloomChain.setSize( device, width, height );
		this._finishChain.setSize( device, width, height );

		// 作り直されたビューを参照側へ張り直す
		for ( let i = 0; i < this._bloomLevels.length; i ++ ) {

			this._composite.setInput( `uBloom${i}`, this._bloomLevels[ i ].targetView! );

		}

		this._ssrTemporal.setInput( 'uSSRCurrent', this._ssr.targetView! );

		this._dofBokeh.setInput( 'uCocTex', this._dofCoc.targetView! );
		this._dofBlur.setInput( 'uBokeTex', this._dofBokeh.targetView! );
		this._dofComposite.setInput( 'uBokeTex', this._dofBlur.targetView! );
		this._motionBlur.setInput( 'uVelNeighborTex', this._motionBlurNeighbor.targetView! );

		for ( let i = 1; i < LUMINANCE_LEVELS; i ++ ) {

			this._luminancePasses[ i ].setInput( 'uSrc', this._luminancePasses[ i - 1 ].targetView! );

		}

		this._exposure.setInput( 'uLuminanceTex', this._luminancePasses[ LUMINANCE_LEVELS - 1 ].targetView! );

	}

	// gBufferのビューが作り直されたときに繋ぎ直す
	public setGBuffer( position: GPUTextureView, normal: GPUTextureView, velocity: GPUTextureView ) {

		for ( const pass of [ ...this._deferredChain.passes, ...this._screenChain.passes ] ) {

			pass.setInput( 'uGbufferPos', position );
			pass.setInput( 'uGbufferNormal', normal );
			pass.setInput( 'uVelTex', velocity );

		}

		// 近傍パスが読むのはタイルの結果（gBufferの速度ではない）
		this._motionBlurNeighbor.setInput( 'uVelTex', this._motionBlurTile.targetView! );

	}

	// トーンマップ前のシーンバッファ（ブルームの輝度抽出元）と、SSR が引く前フレームのシーンを繋ぐ
	public setScene( scene: GPUTextureView, prevScene: GPUTextureView ) {

		this._bright.setInput( 'uSceneHdr', scene );
		this._luminancePasses[ 0 ].setInput( 'uSrc', scene );
		this._ssr.setInput( 'uPrevScene', prevScene );

	}

	// カメラのDoF設定からCoCの係数を作る（webgl側 PipelinePostProcess.update と同じ式）。
	// あわせて lightShaft と SSAO のジッタを次のフレームへ進める
	public update( camera: Camera ) {

		const jitter = this._lightShaft.uniforms.uFrame;

		jitter.value = ( jitter.value + 1 ) % LIGHT_SHAFT_JITTER_CYCLE;
		this._ssao.uniforms.uFrame.value = jitter.value;

		const kFilmHeight = camera.dofParams.kFilmHeight;
		const focalLength = 0.5 * kFilmHeight / Math.tan( 0.5 * ( camera.fov / 180 * Math.PI ) );

		// ピントの距離が焦点距離を下回ると係数の分母（focusDistance - focalLength）が 0 以下になる
		const focusDistance = Math.max( camera.dofParams.focusDistance, focalLength );

		const maxCoc = DOF_MAX_COC;
		const coeff = focalLength * focalLength / ( camera.dofParams.fNumber * ( focusDistance - focalLength ) * kFilmHeight * 2.0 );

		this._dofParams.set( focusDistance, maxCoc, 1.0 / maxCoc, coeff );

	}

	// 描画の前に呼び、自動露出を寄せる時間を決める（webgl 側の PipelinePostProcess.beforeRender と同じ判定。負なら目標へ合わせる）
	public beforeRender( event: EntityUpdateEvent ) {

		const step = isTimeCodeStep( this._prevTimeCode, event );

		this._prevTimeCode = event.timeCode;
		( this._exposure.uniforms.uAutoExposure.value as MTP.Vector ).x = step ? event.timeDelta : - 1;

	}

	// gBufferから法線・lightShaft・SSAO・SSR を作る（シェーディングの前）
	public renderDeferred( device: GPUDevice, encoder: GPUCommandEncoder, frameBindGroup: GPUBindGroup, input: GPUTextureView, lightBindGroup: GPUBindGroup, onPass?: PassCallback ) {

		this._deferredChain.render( device, encoder, frameBindGroup, input, lightBindGroup, onPass );

	}

	// シーンの仕上げ（forwardのあと）。画面へ出すビューを返す
	public renderPost( device: GPUDevice, encoder: GPUCommandEncoder, frameBindGroup: GPUBindGroup, scene: GPUTextureView, onPass?: PassCallback ) {

		const screen = this._screenChain.render( device, encoder, frameBindGroup, scene, undefined, onPass );

		// 露出の描画先はフレームごとに入れ替わるので、今フレームに書いた方を読む側へ繋ぎ直す
		this._bright.setInput( 'uExposureTex', this._exposure.targetView! );
		this._colorCollection.setInput( 'uExposureTex', this._exposure.targetView! );

		this._bloomChain.render( device, encoder, frameBindGroup, screen, undefined, onPass );

		return this._finishChain.render( device, encoder, frameBindGroup, screen, undefined, onPass );

	}

	// SSAO / lightShaft / SSR はシェーディングが読む先に結果が残るため、無効時も走らせて出力を0にする。
	// DoF / モーションブラーはチェーンを素通りさせるだけでよい
	public applyPipelineConfig( config: PipelineConfig ) {

		// EV をブルームの抽出とトーンマップの前に掛ける倍率 2^exposure にする
		if ( config.exposure !== undefined ) {

			this._exposure.uniforms.uExposure.value = Math.pow( 2, config.exposure );

		}

		const autoExposure = this._exposure.uniforms.uAutoExposure.value as MTP.Vector;

		if ( config.autoExposure !== undefined ) {

			const enabled = config.autoExposure ? 1 : 0;

			// オフの間の履歴は EV を持たないので、入れた直後は目標へ合わせる
			if ( enabled !== autoExposure.w ) this._prevTimeCode = undefined;

			autoExposure.w = enabled;

			for ( const luminancePass of this._luminancePasses ) {

				luminancePass.enabled = config.autoExposure;

			}

		}

		const speed = this._exposure.uniforms.uAutoExposureSpeed.value as MTP.Vector;

		if ( config.autoExposureSpeedUp !== undefined ) speed.x = config.autoExposureSpeedUp;
		if ( config.autoExposureSpeedDown !== undefined ) speed.y = config.autoExposureSpeedDown;
		if ( config.autoExposureMin !== undefined ) autoExposure.y = config.autoExposureMin;
		if ( config.autoExposureMax !== undefined ) autoExposure.z = config.autoExposureMax;

		// 式の番号（colorCollection.wgsl の pp.uToneMapType）。文字列の表を引くと player の改名で壊れるので、配列の位置で決める
		let toneMapType = 0;

		if ( config.toneMap ?? true ) {

			toneMapType = TONE_MAP_TYPES.indexOf( config.toneMapType ?? 'aces' ) + 1;

		}

		this._colorCollection.uniforms.uToneMapType.value = toneMapType;

		// 輝度抽出・ぼかしを止めても合成が古い結果を足さないよう、合成も一緒に止める
		if ( config.bloom !== undefined ) {

			for ( const bloomPass of this._bloomChain.passes ) {

				bloomPass.enabled = config.bloom;

			}

			this._composite.enabled = config.bloom;

		}

		if ( config.bloomThreshold !== undefined ) {

			this._bright.uniforms.uThreshold.value = config.bloomThreshold;

		}

		if ( config.bloomBrightness !== undefined ) {

			this._bright.uniforms.uBrightness.value = config.bloomBrightness;

		}

		// 無効時は uIntensity の0で寄与が消える
		if ( config.ssao !== undefined ) {

			this._ssao.uniforms.uIntensity.value = config.ssao ? 1 : 0;

		}

		if ( config.lightShaft !== undefined ) {

			this._lightShaft.uniforms.uIntensity.value = config.lightShaft ? 1 : 0;

		}

		if ( config.ssr !== undefined ) {

			this._ssr.uniforms.uEnabled.value = config.ssr ? 1 : 0;

		}

		if ( config.dof !== undefined ) {

			this._dofCoc.enabled = config.dof;
			this._dofBokeh.enabled = config.dof;
			this._dofBlur.enabled = config.dof;
			this._dofComposite.enabled = config.dof;

		}

		if ( config.motionBlur !== undefined ) {

			this._motionBlurTile.enabled = config.motionBlur;
			this._motionBlurNeighbor.enabled = config.motionBlur;
			this._motionBlur.enabled = config.motionBlur;

		}

		if ( config.motionBlurPower !== undefined ) {

			this._motionBlur.uniforms.uPower.value = config.motionBlurPower;

		}

	}

	public dispose() {

		this._deferredChain.dispose();
		this._screenChain.dispose();
		this._bloomChain.dispose();
		this._finishChain.dispose();

	}

}
