# 軽量レンダラー（LiteRenderer。webgl のみ）

- deferred を通らず、マテリアルのシェーダーの中でライト・影・環境光・トーンマップまで済ませて直接描くレンダラー。G バッファ・SSAO・SSR・環境マップ（PMREM）・後処理・空のメッシュを持たない。重い端末向けと、player に deferred のコードを入れたくないプロジェクト向け
- `Renderer` と `LiteRenderer` は共通の親 `RenderCore`（`webgl/Renderer/RenderCore`）を継承する。描画対象の振り分け・ライトの収集・シャドウマップ・1回分の描画（プログラム・uniform・VAO）は `RenderCore` にあり、どのパスをどの順で描くかだけを各レンダラーが持つ。`RenderCore` と `LiteRenderer` から deferred・後処理・環境マップに繋がるモジュール（`DeferredRenderer`・`PipelinePostProcess`・`PMREMRender`・`Sky`・`RenderView`）を import しない（軽量だけのバンドルに入ってしまう）

## 選び方
シーンのファイルの `rendererType` が `"lite"` なら軽量、無ければふつうのレンダラー（既存のシーンは書き換えなくてよい）。
- エディタ: Renderer パネルの type で切り替える。canvas はレンダラーが作るので、種類が変わるとエンジンとエディタを丸ごと作り直す（`OREngineProvider` が種類を key にしている）。種類の読み書きと、今のレンダラーが持たない設定を保存で消さない処理は `packages/orengine/editor/lib/RendererType`
- player: ビルド時にシーンを読み、`lite` なら `@or-renderer` と `maxpower` を軽量のエントリ（`packages/maxpower/webgl/lite/index.ts`）へ向ける（`host/vite/configs.ts`）。ランタイムは自分の種類を知らない
- webgpu・headless には無い。`lite` のシーンもそのバックエンドのふつうのレンダラーで描く
- 外部のプロジェクト（自前のバンドラ）は、`maxpower` の解決先を軽量のエントリへ向ければ `new Engine( MXP.createRenderer )` のまま軽量になる

## シェーダーの対応
deferred のマテリアル（phase に `deferred` を含む）を、`IS_FORWARD_LIT` を define して「不透明の forward」として描く。シェーダーが `frag_h`・`module:common` の順に include した後に `#include <part:lite_h>`、`frag_out` の直前に `#include <part:lite_out>` を入れていれば、`frag_in` の `out*`（色・法線・粗さ・金属・発光）からライティングされる。入れていないシェーダーは `outColor` がそのまま出る。`Material` の既定のシェーダーは、ライティング付きの `LiteRenderer/shaders/basicLit.fs` に差し替えて描く
- GLTFLoader のシェーダー（`Loaders/GLTFLoader/shaders/gltf.fs`）も lite_h / lite_out を入れているので、GLB はそのままライティングされる。GLTFLoader は軽量のエントリからも export している
- くぼみの暗がりは SSAO の代わりに、シェーダーが自分で計算して `outOcclusion`（1 で暗がりなし）へ入れる
- 環境光は `sky/skyColor`・`sky/groundColor`・`sky/intensity` の 2 色を向きで混ぜるだけ（式は `defaultSky.fs` と同じ）。背景に空は描かれない（黒でクリアする）
- 環境マップは自分で焼かないが、焼いた PMREM のアトラスを 1 枚の画像（8bit に収めるため平方根で詰めたもの）にして `setEnvMap( image, scale )` で渡せる。渡すと uniform の `uLiteEnvScale` が 0 より大きくなり、環境光と映り込みを空の 2 色でなくその画像から引く（`scale` は詰めるときに割った明るさの上限。`sky/intensity` も掛かる）。`null` を渡すか `reset` で空の 2 色に戻る。有無を define で分けないのは、渡したときにシェーダーがコンパイルし直しになるのを避けるため（Windows の D3D11 では 1 本に何秒もかかることがある）
- トーンマップの式は `RenderCore` の `_setForwardLitDefines` で forwardLit のプログラムの define にする。変えると、版の番号をマテリアルごとに比べて、その時点で描かれていないマテリアルも次に描くときに作り直す。露出は明るさを測れないので、手動の値を uniform（`uLiteExposure`）で受けるだけ
- forward・ui のマテリアルは `IS_FORWARD` のまま描く。背後の画像（`uDeferredTexture`）・G バッファのテクスチャは渡らず、トーンマップも掛からない

## ふつうの player に軽量の分を入れない
- `IS_FORWARD_LIT` の分岐は、`lite` でないシーンの player ビルドでシェーダーから落とす（ShaderBuilder の `undefinedNames`）。`basic.fs` に直接ライティングを足さず `basicLit.fs` に分けているのも同じ理由

## その他
- エディタでは canvas の MSAA を切っている（offscreen のビューを canvas へ blit するため。MSAA の canvas へは blit できない）。アプリ側（`createLiteRenderer` の既定）は MSAA が効くので、輪郭の滑らかさはエディタと少し違う
- 見え方の確認用のシーンは demo-webgl の `renderer-lite`（`material-pbr` と同じ内容で `rendererType` だけ違う）
