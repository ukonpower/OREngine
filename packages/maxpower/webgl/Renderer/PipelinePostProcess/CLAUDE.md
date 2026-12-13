# HDR（露出・トーンマップ・ブルーム）

webgl（このディレクトリ）と webgpu（`packages/maxpower/webgpu/Renderer/PipelinePostProcess`）で同じ作りにしている。

- 後処理の流れはどちらのバックエンドも同じ: 露出（1x1）→ DoF / モーションブラー → ブルーム合成 → 露出 + トーンマップ + linear→sRGB（colorCollection）→ FXAA。トーンマップより前は HDR のまま
- 露出: ビューごとに後処理の先頭の露出のパス（webgl `shaders/exposure.fs` / webgpu `exposure.wgsl`）が倍率を 1x1 のバッファの `.x` に書き、ブルームの抽出と colorCollection はそこから読む（`uExposureTex`）。フィールドは `pipeline/exposure/ev`（`PipelineConfig.exposure`）で、トーンマップを切っても掛かる。自動露出は次の節
- トーンマップ: `pipeline/toneMap/type` で `aces`（既定）/ `agx` / `neutral` を選ぶ（`TONE_MAP_TYPES`）。webgl は `tonemap.module.glsl` の `toneMap()` を `TONEMAP_<式>` の define で選び（`Renderer/ToneMap` の `toneMapDefines`）、player はシーンが選んだ式以外の分岐を落とす（`host/vite/configs.ts` の `playerUndefinedNames`）。webgpu の `colorCollection.wgsl` は3つとも持ち、`pp.uToneMapType`（0 = なし、1〜 = `TONE_MAP_TYPES` の順）で選ぶ
- ブルーム: 露出を掛けた後の明るさを `pipeline/bloom/threshold` と比べ、超えた分に `brightness`（既定 0.1）を掛ける。抜いた光は露出の倍率で割って露出を掛ける前の単位に戻す（合成でシーンに足した後、colorCollection がもう一度露出を掛けるため。戻さないとブルームだけ露出が2回掛かり、露出の倍率が大きいほどブルームが強くなる）
- 軽量レンダラーの露出・トーンマップは `packages/maxpower/webgl/LiteRenderer/CLAUDE.md`

## 自動露出

`pipeline/exposure/auto`（`PipelineConfig.autoExposure`。既定オフ）で、画面の明るさを測って露出を寄せる。webgl・webgpu で同じ式・同じ設定。CPU への読み戻しはしない。

- 測光: 露出のパスの前の縮小のパス（`luminance/0`〜`2`。webgl `shaders/luminanceReduce.fs` / webgpu `luminanceReduce.wgsl`）が、シェーディングバッファ（ブルームの抽出と同じ入力。webgpu は `uSceneHdr` と同じシーンの HDR）を 1/4 ずつ3段縮める（`resolutionRatio` 1/4・1/16・1/64）。各画素は前の段の 4×4 画素を `texelFetch` / `textureLoad` で読んで平均し、log2 輝度（`log2( max( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 ) )`）を取るのは1段目だけ（webgl は define `LUMINANCE`、webgpu は `pp.uLuminance`）。webgl のシェーディングバッファは NEAREST なのでバイリニアに頼らない
  - 縮小後の大きさは webgl の `PostProcessPass` が切り捨て、webgpu の `PostProcess` が切り上げる。丸めはそろえず、読む座標を `min( base + ivec2( x, y ), textureSize - 1 )` で前の段の端に寄せる（webgpu で範囲の外を読まないため）。webgl は端の画素（1080 の高さで下の 56px）を平均に入れない
  - 1x1 まで縮めず、露出のパスが最後の段の全画素をループで読んで平均する（1x1 まで縮めると最後の1画素が前の段の 4×4 しか読まない）
- 目標: `clamp( log2( 0.18 ) - 平均, min, max )`（log2 輝度の平均 = 幾何平均が 0.18 に来る EV）
- 順応: UE の Eye Adaptation と同じく、目標から遠いうちは EV/秒 の一定の速さで線形に動き、目標まで 1.5 EV（`TRANSITION`。UE の `r.EyeAdaptation.ExponentialTransitionDistance` の既定値）に入ったら、傾きをつないで指数で寄せる（シェーダーでは「線形に進んだ残り」と「指数で寄せた残り」の大きい方を取る）。速さは画面が明るくなって露出を下げるとき `speedUp`、暗くなって上げるとき `speedDown`（UE の Speed Up / Speed Down と同じ向きと既定値）。差に比例して詰める指数（`1 - exp( -speed * timeDelta )`）だけにしないのは、大きく明るさが変わったときに一気に動いて速すぎるため。寄せ方が前の EV と目標の差で変わるので、計算はシェーダーで行う。倍率は `2^( ev + pipeline/exposure/ev )` で、手動の EV は自動のとき補正として足す。出力は `.x` に倍率、`.y` に順応後の EV（次のフレームの履歴）
- 履歴: 1x1 を2枚入れ替え、RenderView ごとに持つ。webgl は `ssrTemporal` と同じく FrameBuffer を入れ替え（`update`）、読む側の `uExposureTex` も差し替える。webgpu は `PostProcessPass` の `pingPong: 'uExposureHistory'` で、読む側は `renderPost` で毎フレーム繋ぎ直す
- 寄せるか目標へ合わせるか: 描く前（`beforeRender`）に CPU で決め、寄せる時間（`timeDelta`。合わせるときは負の値）を uniform で渡す。同じビューで前に描いたときから `timeCode` が `timeDelta` だけ進んだら寄せ（`core/utils/TimeJump` の `isTimeCodeStep`）、それ以外（最初・シーク・一時停止・同じ時刻の描き直し・自動露出を入れた直後）は合わせる
  - `timeDelta` は実時間の差で一時停止中も 0 にならず、`timeElapsed` はエンジンの時刻でシークしても飛ばないので、`timeCode` で比べる。`playing` は見ない（shot は `playing: false` で 1/60 秒ずつ `timeCode` と `timeDelta` を揃えて進める）
  - shot（`--time`）は最後のコマを同じ時刻で何回か描くので、収まった露出で撮る。`frames` の連続したコマは順応の途中も撮れる
- 設定: `pipeline/exposure/auto` / `speedUp`（3）/ `speedDown`（1）/ `min`（-6）/ `max`（6）→ `PipelineConfig.autoExposure` / `autoExposureSpeedUp` / `autoExposureSpeedDown` / `autoExposureMin` / `autoExposureMax`
- オン・オフはキーフレームで切り替えない。webgl の露出のパスは define `AUTO_EXPOSURE` で分岐し、シーンの `pipeline/exposure/auto` が true でない player では `host/vite/configs.ts` の `playerUndefinedNames` で落とす（トーンマップの式と同じ）。webgpu は `pp.uAutoExposure.w` で分岐する。縮小のパスはブルームと同じく `enabled` で止める（オフのシーンの player にもコードは残る）
- 対象外: 軽量レンダラー（HDR のバッファを持たない）、ヒストグラムによる外れ値の除去、Camera ごとの露出
