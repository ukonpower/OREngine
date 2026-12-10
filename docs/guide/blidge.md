# Blender からシーンを送る

BLidge を使うと、Blender で作ったオブジェクト・カメラ・ライトとそのアニメーションを、エディタのシーンに読み込めます。読み込んだオブジェクトにはエディタでコンポーネントを付けられ、player ビルドでも同じように再生されます。

## 1. BLidgeClient を付ける

Hierarchy パネルで `Root` を選び、Property パネルの **Add Component** から **Utility › BLidgeClient** を選びます。

`BLidgeClient` を付けたエンティティの子に `blidgeRoot` が追加され、その下に Blender のオブジェクトと同じ名前のエンティティが作られます。

## 2. 読み込み方を選ぶ

`BLidgeClient` の `mode` で、Blender のシーンを受け取る方法を選びます。

| `mode` | 受け取り方 |
| --- | --- |
| `websocket` | BLidge の WebSocket サーバーに接続し、Blender での編集をそのまま受け取ります。制作中に使います。 |
| `json` | `project/public/blidge-scene.json` を読み込みます。player ビルドではこちらを使います。 |

### websocket

`websocket/url` に BLidge の WebSocket サーバーの URL を設定します。既定値は `ws://localhost:3100` です。接続が切れたときは **Reconnect** を押します。

接続している間は、次のものが Blender からエディタへ送られます。

- オブジェクトの追加・削除・変形とアニメーション
- タイムラインの時刻と再生・停止
- Blender で選んだオブジェクト。エディタでも同じエンティティが選ばれます。

### json

Blender のシーンを書き出した JSON を `project/public/blidge-scene.json` に置きます。player ビルドでは、この JSON が `out.html` に含まれます。

## 3. glTF の形を使う

Blender のメッシュを glTF ファイルから読み込むときは、`gltf` を有効にし、`gltfPath` に glTF ファイルのパスを設定します。既定値は `/scene.glb` です。`/` で始まるパスは `project/public/` からのパスです。

## 作られるエンティティ

Blender のオブジェクトの種類によって、エンティティに付くコンポーネントが変わります。

| Blender のオブジェクト | 付くコンポーネント |
| --- | --- |
| 立方体・球・円柱・平面・メッシュ | `Mesh`。マテリアルは既定のものです。 |
| glTF のメッシュ | `Mesh`。形とマテリアルは、glTF ファイルの同じ名前のオブジェクトから取ります。 |
| ライト | `Light`。種類（directional / spot）・色・強さ・影の有無を Blender から取ります。 |
| カメラ | 付きません。`Camera` を付けると、画角を Blender から取ります。 |

これらのエンティティはシーンに保存されません。読み込むたびに Blender のシーンから作り直されます。位置・回転・大きさは Blender で変えます。

## コンポーネントを付ける

BLidge が作ったエンティティにも、エディタでコンポーネントを付けられます。Hierarchy パネルで `blidgeRoot` の下のエンティティを選び、Property パネルの **Add Component** から付けます。

付けたコンポーネントとフィールドの値は、`BLidgeClient` の中にエンティティの名前で保存されます。Blender でオブジェクトの名前を変えると、付けたコンポーネントは外れます。

### マテリアルを差し替える

次のコンポーネントは、BLidge が作った `Mesh` のマテリアルを差し替えます。Blender の立方体などに付けます。

```ts
// project/Resources/Components/Objects/OrangeLook/index.ts
import * as MXP from 'maxpower';

import frag from './shaders/main.fs';

// BLidge が作った Mesh のマテリアルを差し替える
export class OrangeLook extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const mesh = this.entity.getComponent( MXP.Mesh );

		if ( mesh ) {

			mesh.material = new MXP.Material( {
				name: 'OrangeLook',
				phase: [ 'shadowMap', 'deferred' ],
				frag,
			} );

		}

	}

}
```

```glsl
// project/Resources/Components/Objects/OrangeLook/shaders/main.fs
#include <module:common>
#include <part:frag_h>

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( 1.0, 0.3, 0.1, 1.0 );

	#include <part:frag_out>

}
```

- `BLidgeClient` は、Blender のシーンを読み込むたびに `Mesh` を作ってから、付けたコンポーネントを付け直します。そのため、コンストラクタで `getComponent( MXP.Mesh )` すると BLidge の `Mesh` を取れます。
- `Mesh` は BLidge のものなので、`dispose` で外しません。
- `Mesh` を自分で `addComponent` すると、BLidge の `Mesh` が置き換わり、Blender の形が表示されなくなります。

シェーダーの書き方は、[シェーダーを書く](./shader)で説明しています。

## アニメーション

Blender で付けたアニメーションは、エディタのタイムラインで再生されます。再生されるのは、位置・回転・大きさ・表示と非表示・ライトの色と強さです。

Blender のアニメーションのキーは、エディタでは編集できません。Timeline パネルには読み取り専用の行として表示されます。キーを変えるときは Blender で編集します。

BLidge が作ったエンティティにも、エディタでキーフレームを打てます。Blender のアニメーションがある要素には打てません。

::: warning 注意
player ビルドの前に、`mode` を `json` にします。player ビルドは WebSocket に接続しないので、`websocket` のままでは Blender のシーンが読み込まれず、**Play** が表示されません。

`gltf` を有効にしたときは、glTF ファイルは `out.html` に含まれません。`project/dist/player/` に別のファイルとしてコピーされるので、`out.html` と一緒に配信します。
:::

## 関連ページ

- [キーフレームを打つ](./keyframe): エディタでキーフレームを打ちます。
- [player ビルドを作る](./player-build): シーンを `out.html` に出力します。
- [BLidgeClient](../reference/components/blidge-client): `BLidgeClient` のフィールドの一覧です。
