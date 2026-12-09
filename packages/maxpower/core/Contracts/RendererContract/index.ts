import type { Entity, EntityUpdateEvent } from '../../Entity';
import type { Serializable } from '../../Serializable';
import type { RenderViewContract, RenderViewOptions } from '../RenderViewContract';
import type { TexProceduralContract, TexProceduralParam } from '../TexProceduralContract';
import type * as BSP from 'basepower';
import type * as MTP from 'mathpower';

// 1パス分の GPU の時間（DEV のプロファイラー用）。view はそのパスを描いたビューで、ビューに依らないパス（影・環境マップなど）は null。
// レンダラーは DEV のとき、1フレーム分ずつ "gpuTimes" イベント（引数は GPUPassTime[]）で出す。GPU の読み戻しを待つので数フレーム遅れて届く
export type GPUPassTime = { name: string, ms: number, view: RenderViewContract | null };

// バックエンドごとのRendererが満たす口。EntityUpdateEvent.renderer としてComponentも触る
export interface RendererContract extends Serializable {

	globalUniforms: BSP.Uniforms;
	readonly resolution: MTP.Vector;
	readonly canvas: HTMLCanvasElement;

	// 画面中心にあるシーンのビュー空間深度（オートフォーカス用）。
	// シーンカメラで描いたビューの直近値で、非同期リードバックのため数フレーム遅れる。
	// 未対応バックエンドは undefined、中心に何も描かれていないフレームは null
	readonly centerDepth?: number | null;

	// DEV のプロファイラーが測っている数。0 より大きい間だけ、パスごとの GPU の時間を測って "gpuTimes" を出す
	// （WebGL はパスごとに GPU を待つので、測っている間は描画が遅くなる）
	profiling?: number;

	createView( opt?: RenderViewOptions ): RenderViewContract;

	// フレーム1回。シーン全体で共有する資源（ライト・シャドウ・環境マップ）を更新する
	prepareScene( root: Entity, event: EntityUpdateEvent ): void;

	// view の視点でシーンを描く。出力先は view の作り方で決まる（canvas か view 自身のバッファ）
	render( view: RenderViewContract, event: EntityUpdateEvent ): void;

	resize( resolution: MTP.Vector ): void;

	// シーンを捨てて別のシーンを読む前に、生成直後の状態へ戻す。
	// シーン側から差し替えられた所有物（空のマテリアル等）と scene.json 由来の設定を既定値へ戻し、
	// 捨てたシーンのオブジェクトに紐づく GPU 資源のキャッシュを解放する
	reset(): void;

	// .tex（プロシージャルテクスチャ）をバックエンド固有の実装で組み立てる
	createTexProcedural( param: TexProceduralParam ): TexProceduralContract;

}
