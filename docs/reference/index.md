# リファレンス

OREngine に入っているコンポーネントのフィールドとメソッドを、1つのコンポーネントにつき1ページで説明します。区分は、エディタの **Add Component** のメニューと同じです。

`Engine`・`Entity` などのエンジンのクラスは[ランタイム API](./api/)に、コンポーネントが名前で引く部品は [Library](./library/) にあります。

## Built-in

| コンポーネント | 説明 |
| --- | --- |
| [`Camera`](./components/camera) | シーンを映すカメラです。透視投影と平行投影、ピントの合わせ方を設定します。 |
| [`Light`](./components/light) | ディレクショナルライトとスポットライトです。影を落とします。 |
| [`Mesh`](./components/mesh) | `Geometry` と `Material` を組にして、形を描きます。 |

## Camera

| コンポーネント | 説明 |
| --- | --- |
| [`CameraOrbitAnim`](./components/camera-orbit-anim) | エンティティを原点のまわりの円周に沿って動かし、原点の方へ向けます。 |
| [`CameraShake`](./components/camera-shake) | カメラが描画に使う向きを、時間に合わせて小さく揺らします。 |
| [`LookAt`](./components/look-at) | エンティティを、指定したエンティティの方へ向けます。 |
| [`OrbitControls`](./components/orbit-controls) | ポインタとタッチの操作で、エンティティを注視点のまわりに回します。エディタのビューポートのカメラが使っています。 |

## Object

| コンポーネント | 説明 |
| --- | --- |
| [`ObjectRotate`](./components/object-rotate) | エンティティを Y 軸まわりに回し続けます。 |

## Utility

| コンポーネント | 説明 |
| --- | --- |
| [`Animation`](./components/animation) | キーフレームを再生します。キーを打つと、エディタが追加します。 |
| [`BLidgeClient`](./components/blidge-client) | Blender から BLidge で送ったシーンを読み込み、エンティティとして並べます。 |
| [`Cloner`](./components/cloner) | 子のエンティティを、並べ方に従って複製し、複製ごとに時刻を遅らせます。 |
| [`Music`](./components/music) | トラックごとに楽器のシェーダーで音を作り、タイムラインに合わせて曲を鳴らします。 |

## コードから使うクラス

エディタのメニューには表示されず、コードから使うコンポーネントとクラスです。`GPUCompute` と `GPUComputePass` はコンポーネントではなく、コンポーネントの中で作って使います。

| コンポーネント | 説明 |
| --- | --- |
| [`BLidger`](./components/blidger) | Blender から送られたオブジェクトの位置・形・ライトを、エンティティに設定します。 |
| [`GPUCompute`](./components/gpu-compute) | `GPUComputePass` を順に実行して、GPU で計算を進めます。 |
| [`GPUComputePass`](./components/gpu-compute-pass) | テクスチャに値を書く1回分の計算を、フラグメントシェーダーで書きます。 |
| [`MaterialOverride`](./components/material-override) | `Mesh` のマテリアルを残したまま、別のマテリアルで描きます。 |
| [`PostProcessPipeline`](./components/post-process-pipeline) | レンダラーの仕上げが終わった画像に、自分で書いたシェーダーのパスをかけます。 |
