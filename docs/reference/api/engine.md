# Engine

`Engine` は `MXP.Serializable` を継承したクラスで、シーンのエンティティ・レンダラー・タイムラインの再生をまとめて持ちます。

コンポーネントからは `this.engine` で、そのコンポーネントが属する `Engine` を参照できます。`this.engine` の型は `Engine` の一部のメンバーだけを持つ型なので、`Engine` のメンバーを使うときは `Engine` に型を変換します。次のコンポーネントは、タイムラインが最後のフレームまで進むと、エンティティを隠します。

```ts
// project/Resources/Components/Objects/HideAtEnd/index.ts
import * as MXP from 'maxpower';
import { Engine } from 'orengine';

// タイムラインが最後まで進んだら、エンティティを隠す
export class HideAtEnd extends MXP.Component {

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		const engine = this.engine as Engine;

		this.entity.visible = event.timeCodeFrame < engine.frameSetting.duration;

	}

}
```

player ビルドは、`Engine` を1つ作ってシーンの JSON を `load` で読み込み、`compileShaders` でシェーダーをまとめてコンパイルしてから、毎フレーム `update` と `render` を呼びます。この処理は player ビルドに含まれているので、自分で書く必要はありません。

## コンストラクタ

```ts
new Engine( createRenderer: ( engine: MXP.EngineContract ) => MXP.Renderer )
```

`createRenderer` には、レンダラーを作る関数を渡します。WebGL のレンダラーは `MXP.createRenderer` です。作った直後の `Engine` は、`root` だけを持つ空のシーンです。

## プロパティ

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `Engine.resources` | `Resources` | 登録したコンポーネント・ライブラリ・テクスチャの一覧です。`Engine` のクラスに1つだけあり、すべての `Engine` で共有します。詳しくは [Resources](./resources) を見てください。 |
| `name` | `string` | シーンの名前です。シーンファイルの `name` が読み込まれます。 |
| `root` | `MXP.Entity` | シーンのいちばん上のエンティティです。シーンのエンティティは、すべてこの下にあります。読み取り専用です。 |
| `renderer` | `MXP.Renderer` | シーンを描くレンダラーです。読み取り専用です。 |
| `canvas` | `HTMLCanvasElement` | レンダラーが描く canvas です。読み取り専用です。 |
| `frame` | `{ current: number, playing: boolean }` | `current` は今のフレーム、`playing` は再生中かどうかです。フレームは1秒を60として数えます。読み取り専用です。 |
| `resolution` | `MTP.Vector` | シーンの出力の解像度です。シーンファイルの `resolution/width` / `resolution/height` が読み込まれ、既定値は 1920×1080 です。読み込むと `setSize` も呼ばれます。読み取り専用です。 |
| `frameSetting` | `{ duration: number, fps: number }` | タイムラインの設定です。`duration` はタイムラインの長さ（フレーム。1秒を60として数えます）で、既定値は `600` です。`fps` はエディタでキーフレームの時刻をそろえる単位で、既定値は `30` です。読み取り専用です。 |
| `time` | `{ code: number, engine: number, delta: number }` | `code` はタイムラインの時刻（秒）、`engine` は `Engine` を作ってからの経過時間（秒）、`delta` は前のフレームからの経過時間（秒）です。`code` は再生中だけ進み、`engine` と `delta` は停止中も進みます。読み取り専用です。 |
| `disposed` | `boolean` | `dispose` を呼んだ後は `true` です。読み取り専用です。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `createEntity( params?: { name?: string } ): MXP.Entity` | この `Engine` に属するエンティティを作ります。作ったエンティティは、`add` でシーンのエンティティの子にするまで描かれません。 |
| `createView( opt?: { offscreen?: boolean } ): MXP.RenderView` | 描く視点を作ります。視点のカメラは、シーンの `Camera` のうち `displayOut` を有効にしたものです。`offscreen` を省くと、`render` の結果が `canvas` に描かれます。 |
| `load( project: OREngineProjectData ): Promise<void>` | シーンの JSON を読み込みます。読み込む前に、今のシーンのエンティティをすべて破棄し、再生を止めて時刻を `0` に戻します。描画の解像度はシーンの解像度になります。読み込み終えると `loaded` イベントを出します。 |
| `setSize( resolution: MTP.Vector ): void` | 描画の解像度を設定します。`canvas` の `width` と `height` も、この値になります。シーンの解像度（`resolution`）は変わりません。次に `load` を呼ぶと、シーンの解像度に戻ります。 |
| `compileShaders( view: MXP.RenderView, onProgress?: ( loaded: number, total: number ) => void ): Promise<void>` | シーンのシェーダーを、`view` で描くときの分だけコンパイルします。`onProgress` には、コンパイルを終えた数と全体の数が渡されます。 |
| `update(): number` | 時刻を進め、シーンのエンティティとコンポーネントを1フレーム分更新します。前のフレームからの経過時間（秒）を返します。 |
| `render( view: MXP.RenderView ): void` | 直前の `update` の後の状態を、`view` の視点で描きます。`update` を1回も呼んでいないときは、何も描きません。 |
| `updateOffline( frame: number, fps: number ): void` | 実際の経過時間を使わず、`frame / fps` 秒の時刻のシーンに更新します。動画の書き出しのように、1フレームずつ時刻を決めて描くときに使います。`update` の代わりに呼び、続けて `render` を呼びます。 |
| `play(): void` | タイムラインの再生を始めます。 |
| `stop(): void` | タイムラインの再生を止めます。 |
| `seek( frame: number ): void` | タイムラインの時刻を `frame` に移します。フレームは1秒を60として数えます。 |
| `init(): void` | シーンのエンティティをすべて破棄し、再生を止めて、作った直後の状態に戻します。 |
| `dispose(): void` | シーンのエンティティをすべて破棄します。 |
| `on( event: string, cb: ( ...args: any[] ) => void ): void` | イベントを受け取る関数を登録します。`once` は1回だけ受け取り、`off` は登録を外します。 |

## イベント

| イベント | 引数 | 説明 |
| --- | --- | --- |
| `loaded` | なし | `load` でシーンを読み込み終えたときに出ます。 |
| `update/frame/play` | `frame` | 再生中の `update` のたびと、`seek` を呼んだときに出ます。 |

## シェーダーに渡す値

`Engine` は、すべてのマテリアルのシェーダーに次の uniform を渡します。`uTime`・`uTimeF`・`uTimeE`・`uTimeEF` は `#include <part:vert_h>` と `#include <part:frag_h>` で、`uResolution` は `#include <part:frag_h>` で宣言されます。ほかの uniform は、使うシェーダーで宣言します。

| uniform | 型 | 値 |
| --- | --- | --- |
| `uTime` | `float` | タイムラインの時刻（秒）。`time.code` と同じ値です。 |
| `uTimeF` | `float` | `uTime` の小数部分です。 |
| `uTimeE` | `float` | `Engine` を作ってからの経過時間（秒）。`time.engine` と同じ値で、停止中も進みます。 |
| `uTimeEF` | `float` | `uTimeE` の小数部分です。 |
| `uTimePrev` | `float` | 前のフレームの `uTime` です。 |
| `uDeltaTime` | `float` | 前のフレームからの経過時間（秒）。1/60 秒より大きくなりません。 |
| `uResolution` | `vec2` | `setSize` で設定した解像度です。 |
| `uAspectRatio` | `float` | 解像度の幅を高さで割った値です。 |

## 関連ページ

- [Entity](./entity): `root` の下に並ぶエンティティのクラスです。
- [Resources](./resources): `Engine.resources` に登録したコンポーネントやライブラリを引く方法です。
- [player ビルドを作る](../../guide/player-build): player ビルドが `Engine` を動かす HTML を出力する手順です。
