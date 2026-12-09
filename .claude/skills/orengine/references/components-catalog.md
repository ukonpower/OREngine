# ビルトインコンポーネント

どのプロジェクトでも使えるコンポーネント。フィールド（path・型・現在値）はここに書き写していないので、`npx orengine-cli components`（全コンポーネントの定義）/ `get <entity>`（付いているものの現在値）で確かめる。パスの書き方は SKILL.md の「最初に」を参照。

登録の実体: `host/app/Resources/registry.ts`（Light / Camera / Mesh）と `packages/orengine/builtin/Components/`（それ以外）。

| 名前 | 実装 | 用途 |
|---|---|---|
| `Camera` | `packages/maxpower/core/Components/Camera` | 描画するカメラ。ピント（DoF）の制御も持つ。tag は `camera` |
| `Light` | `packages/maxpower/core/Components/Light` | ライト（影付き） |
| `Mesh` | `packages/maxpower/core/Components/Mesh` | 描画する形。CLI や JSON から付けても形は入らない（下記） |
| `LookAt` | `builtin/Components/Camera/LookAt` | 注視先へ向ける。field は `target`（entity 参照）。コードからは `setTarget()` |
| `CameraOrbitAnim` | `builtin/Components/Camera/CameraOrbitAnim` | 原点の周りを回るカメラの動き |
| `ShakeViewer` | `builtin/Components/Camera/CameraShake` | カメラの手ぶれ。**ディレクトリ名は `CameraShake` だが登録名は `ShakeViewer`** |
| `OrbitControls` | `builtin/Components/Camera/OrbitControls` | マウス・キーボードでカメラを動かす |
| `ObjectRotate` | `builtin/Components/Object/ObjectRotate` | Y 軸まわりに回し続ける。field は無い（速さは固定） |
| `BLidgeClient` | `builtin/Components/Utility/BLidgeClient` | Blender（BLidge）のシーンを読み込む。ふつうは root に1つ |

`builtin/` は `packages/orengine/builtin/` の略。

## カメラ

ピントは `Camera` だけで決まる（`add-component <entity> Camera` で付ける）。注視先へ向けたいときだけ `LookAt` を `add-component` で足す。

- `Camera` のピントの field は `focus/mode` / `focus/target` / `focus/distance` / `focus/speed` / `focus/fNumber`（DoF の絞り。小さいほどボケる）
  - `LookAt` の `target` / `Camera` の `focus/target` は entity 参照で、値は対象の uuid（`tree` で調べる）。BLidge のエンティティの uuid は `blidge:<Blender での名前>`（`demo-webgl/scenes/main.json` では `"blidge:CamLook"` / `"blidge:CamDof"`）
  - `focus/mode`: `auto` = 画面中心の深度（WebGPU のみ。WebGL では `target` と同じ動きになる）/ `target` = `focus/target` のエンティティまでの距離 / `manual` = `focus/distance`
- エンジンのポストプロセスはレンダラーに組み込まれていて、HDR のまま DoF / モーションブラー → ブルーム合成 → 露出 + トーンマップ + linear→sRGB → FXAA の順に走る（露出の倍率は先頭のパスがビューごとの 1x1 のバッファに書き、ブルームの抽出もそれを掛けてからしきい値と比べる）（色の値・シェーダーの出力はリニアで扱い、sRGB にするのはこの最後だけ）。SSR はポストではなくシェーディングの前に走り、前フレームのシーンから引いた反射を、シェーディングが環境マップの鏡面反射の代わりに使う（粗さ 0.1 以下で全量、0.4 へ向けて環境マップへ戻す。反射を受けるのは deferred の面だけ。映るのは deferred と不透明の forward で、`transparent` の forward は映らない）。作風のパス（レンズ歪み・色収差など）はエンジンに無く、プロジェクトがシーンカメラの `PostProcessPipeline` にパスを足すコンポーネントで持つ（エンジンの仕上げの後に足した順で走る）。見本は `demo-webgl` / `demo-webgpu` の `Resources/Components/Samples/PostProcess/Finalize`（main シーンのカメラに付いている）。`add` にはパスの宣言を渡す（WebGL は `{ name, frag }`、WebGPU は `{ name, wgsl }`）。実体は描くビューごとにエンジンが組む
- レンダラー全体の効果（モーションブラー・SSR・SSAO・DoF・ライトシャフト・トーンマップ・ブルーム等の on/off、空の色）はシーン JSON の `renderer`（`scene-schema.md`）で、CLI では変えられない
- `Camera` の field は `cameraType`（`perspective` / `orthographic`）/ `fov` / `near` / `far` / `orthHeight`（並行投影で見える縦の全幅。横は画面の aspect から決まる）

## ライト

- `Light` の field は `lightType`（`directional` / `spot`）/ `color` / `intensity` / `castShadow` / `angle` / `blend` / `distance` / `shadowDistance` と、`Camera` から継いだ `fov` / `near` 等。`add-component <entity> Light` で付けたライトはスポットライト（`packages/maxpower/core/Components/Light` の初期値）
- `intensity` は Blender と同じ放射量の単位。directional は照度 W/m²（Sun の Strength）、spot は放射束 W（Spot の Power）で、spot は逆二乗で減衰する。明るさの全体調整は renderer の `pipeline/exposure/ev`（EV）で行う
- `distance` は spot のシャドウカメラの far。光はこの距離で切れない
- 向き: ライトは**ローカル +Y が光源へ向かう向き**（光は -Y へ進む）。`tree` の `up` で確かめる。コードで向けるなら `light.lookAt( targetWorldPos )`（中で +Y を合わせる補正をしている）。CLI の `set <entity> euler` で向けるときは、`up` が「ライトの位置 − 照らしたい点」の向きになるよう調整する

## Mesh について

`Mesh` の geometry / material はシーン JSON に保存されない（`Mesh` の field は共通の `enabled` / `tag` だけ）。CLI や JSON で `Mesh` を付けても形の無いエンティティになる。見えるものはコンポーネントで作る（`component-development.md`）。

## 共通の注意

- 全コンポーネント共通の field は `enabled` / `tag`
- public プロパティでも `field()` で登録していなければ CLI の `set`・シーン JSON の `props` から変えられない（JSON に書いても無視される）
- 実在しないコンポーネント名をシーン JSON に書くとエラーにはならず、読み込み時に `unresolvedComponents` として保持されるだけ（`errors` の `unresolvedComponents` に出る）
