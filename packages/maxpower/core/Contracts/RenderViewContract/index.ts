import type { Entity } from '../../Entity';
import type * as MTP from 'mathpower';

// トーンマップの式。aces は ACES のフィット（Stephen Hill）、agx は Blender の AgX の近似、neutral は Khronos PBR Neutral
export const TONE_MAP_TYPES = [ 'aces', 'agx', 'neutral' ] as const;

export type ToneMapType = typeof TONE_MAP_TYPES[ number ];

// ポストエフェクトの有効/無効。シーン設定（Renderer）と、ビューが一時的に被せる上書き（RenderView）で同じ型を使う
export type PipelineConfig = {
	motionBlur?: boolean;
	motionBlurPower?: number;
	ssr?: boolean;
	ssao?: boolean;
	lightShaft?: boolean;
	dof?: boolean;
	// 露出（EV）。ブルームの抽出とトーンマップの前に、色へ 2^exposure を掛ける（Blender の Color Management > Exposure と同じ意味）。
	// 倍率はビューごとの 1x1 のバッファに書いてから各パスが読む（GPU で明るさを測って決める自動露出を同じ口へ入れられるように）
	exposure?: number;
	// トーンマップ。オフだと露出を掛けた色を sRGB にしてそのまま出す
	toneMap?: boolean;
	// player はシーンが指定した式だけをシェーダーに入れる
	toneMapType?: ToneMapType;
	// ブルームは露出を掛けた後の HDR から抽出するので、しきい値は露出後の値で指定する
	bloom?: boolean;
	bloomThreshold?: number;
	bloomBrightness?: number;
	// SSS（肌の表面下散乱）。albedo.w に強さを書いたディファードの物体の diffuse をぼかす。
	// 半径はシーン全体で1つで、ワールド単位の散乱距離
	sss?: boolean;
	sssRadius?: number;
	// スーパーサンプリング。ビューの解像度の superSampling 倍（整数）で描き、最後に superSampling × superSampling 画素の平均で縮める。
	// 画素より細かい物（数 px の粒・細い線）のがたつきを、画素の中の面積で混ぜて抑える。WebGPU のみ。
	// superSamplingExportOnly なら、書き出し用のビュー（RenderViewOptions.export）だけに掛け、エディタの画面・player は等倍で描く
	superSampling?: number;
	superSamplingExportOnly?: boolean;
};

// scene.json に renderer/pipeline が無いときの値。reset でもここへ戻る。エディタは既定値から変えたかの判定に使う
export const createDefaultPipelineConfig = (): PipelineConfig => ( {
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

// readRenderImage で読み戻せる途中の絵の名前。バックエンドごとのパスのラベルに頼らず、同じ名前で同じ段の絵を指す。
// lit: 光の計算を終えた HDR・リニアの絵。不透明・透明の forward まで重ね、DoF・モーションブラー・ブルーム・トーンマップ・linear→sRGB の前
export type RenderImageName = 'lit';

// 読み戻す画素の矩形。原点は左下（WebGL の readPixels と同じ向き）
export type PixelRect = {
	x: number;
	y: number;
	width: number;
	height: number;
};

// createView の指定。offscreen のビューは最終出力を自分のバッファに留め、canvas へは出さない
// （エディタが重ね描きしてから任意の canvas へ写すため）。省略時は render の最後で renderer の canvas に出る。
// export は書き出し（MP4・シーン CLI の shot / frames）のビュー。superSamplingExportOnly のスーパーサンプリングが掛かる
export type RenderViewOptions = {
	offscreen?: boolean;
	export?: boolean;
};

// 視点ごとの描画資源（G-Buffer・ポストプロセスの履歴RT）とその視点の設定。
// シーン全体で共有する資源（ライト・シャドウ・環境マップ）は Renderer が持つ
export interface RenderViewContract {

	// null = シーンの displayOut カメラで描く
	camera: Entity | null;

	// シーン設定に触れずに一時的に被せるパイプライン設定（null で解除）
	pipelineOverride: PipelineConfig | null;

	// このビューの描画解像度。null = renderer の解像度に追従する。
	// エディタの Screen パネルごとに解像度スケールを変えるため、ビュー単位で持てるようにしている
	size: MTP.Vector | null;

	dispose(): void;

}
