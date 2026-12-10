# サイズを減らす

`out.html` の大きさは、player ビルドのログの `Output size` で測ります。コードやシーンを変えたら player ビルドを作り直し、`Output size` がどれだけ変わったかで判断します。

## 大きさを測る

`npm run player:build` のログの最後に、次の行が表示されます。

```text
Input size: 114,968 bytes
Output size: 31,785 bytes (27.647 %)
```

`Input size` は圧縮する前の JavaScript、`Output size` は `out.html` の大きさです。圧縮した後の大きさは、圧縮する前の大きさや gzip した大きさと比例しません。判断には `Output size` だけを使います。

リポジトリのルートに作られる `stats.html` をブラウザで開くと、player ビルドに含まれたコードの内訳が表示されます。何が含まれているかを調べるときに使います。

## 含まれるものを減らす

- player ビルドには、シーンに置いたコンポーネントだけが含まれます。確かめるために置いたままのコンポーネントは、シーンから外します。
- コンポーネントから npm のパッケージを import すると、そのパッケージのコードも `out.html` に含まれます。
- G バッファ・SSAO・環境マップ・ポストエフェクトを使わないシーンは、軽量レンダラーで描くと、ふつうのレンダラーのコードが含まれなくなります。[軽量レンダラーを使う](./lite-renderer)で説明しています。
- shader_minifier をインストールしていないと、シェーダーが minify されず、`out.html` が大きくなります。ログに `ShaderBuilder: minify をスキップしました` と表示されたら、[インストール](../getting-started/installation)の手順 2 を行います。

## tree-shaking を壊さない書き方

player ビルドは、モジュールの中で使っていない関数とクラスを `out.html` に含めません。次の2つの書き方をすると、使っていないコードも含まれます。

### `import * as` で読んだクラスを extends しない

`import * as MXP from 'maxpower'` で読んだクラスを `extends MXP.Geometry` のように継承すると、そのクラスを使っていなくても `out.html` に含まれます。使わないこともあるクラスを1つのファイルにまとめるときは、継承するクラスを名前で import します。

```ts
// project/Resources/Shared/PointsGeometry/index.ts
import { Geometry } from 'maxpower';

// count 個の点を原点に置いた Geometry
export class PointsGeometry extends Geometry {

	constructor( count: number ) {

		super();

		this.setAttribute( 'position', new Float32Array( count * 3 ), 3 );

	}

}
```

コンポーネントのクラスは、シーンに置いたものだけが読み込まれます。そのため、`extends MXP.Component` のままでかまいません。

### `export namespace` を使わない

TypeScript の `export namespace` にまとめた関数は、使っていないものも含まれます。関数は1つずつ `export function` で書きます。

## プロパティ名の改名で壊れる書き方

player ビルドは、`out.html` を小さくするために、オブジェクトのプロパティ名を短い名前に書き換えます。引用符で囲んだキー（`{ 'cube': … }`）も書き換えます。次の名前は書き換えません。

- `u` と大文字で始まる名前（`uTime`）
- 大文字と `_` だけの名前（`USE_NOISE`）
- `__` で始まる名前
- シーンに保存されたコンポーネントの名前とフィールドの名前

書き換えはエディタでは行われないので、次の書き方はエディタでは動き、player ビルドでだけ壊れます。

### 文字列で引く表は Map で持つ

フィールドの値など、実行するときに決まる文字列でオブジェクトのプロパティを引くと、player ビルドでは値が見つかりません。`{ cube: …, sphere: … }` のキーは書き換えられ、`'cube'` という文字列は書き換えられないためです。文字列で引く表は `Map` で持ちます。

次のコンポーネントは、`shape` で選んだ名前の形を `Map` から引いて、`Mesh` の形にします。

```ts
// project/Resources/Components/Objects/ShapeSwitch/index.ts
import * as MXP from 'maxpower';

// 形の名前から Geometry を作る関数を引く表
const GEOMETRIES = new Map<string, () => MXP.Geometry>( [
	[ 'cube', () => new MXP.CubeGeometry() ],
	[ 'sphere', () => new MXP.SphereGeometry() ],
] );

// shape で選んだ形の Mesh を付ける
export class ShapeSwitch extends MXP.Component {

	private shape = 'cube';

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const mesh = this.entity.addComponent( MXP.Mesh, { geometry: GEOMETRIES.get( this.shape )!() } );

		this.field( 'shape', () => this.shape, ( v: string ) => {

			this.shape = v;
			mesh.geometry = GEOMETRIES.get( v )!();

		}, {
			format: { type: 'select', list: [ ...GEOMETRIES.keys() ] },
		} );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

### uniform と define の名前

マテリアルの `uniforms` と `defines` のキーは、そのままシェーダーの中の名前として使われます。uniform の名前は `uTime` のように `u` と大文字で始め、define の名前は `USE_NOISE` のように大文字と `_` だけで書きます。ほかの名前は player ビルドで書き換えられ、シェーダーの中の名前と合わなくなります。

## シェーダーの minify で壊れる書き方

シェーダーは、`#include` をすべて展開した形で shader_minifier にかけられます。minify はエディタでも行われるので、ここで壊れたシェーダーはエディタでもコンパイルエラーになります。

### uniform は module より前に宣言する

shader_minifier は、どこから呼んでも同じ uniform を引数に渡している関数について、引数をその uniform の直接の参照に書き換えます。その関数より後ろで uniform を宣言していると、コンパイルに失敗します。

uniform を引数に渡して module の関数を呼ぶシェーダーでは、`#include <part:frag_h>` と自分の uniform の宣言を、module の include より前に書きます。軽量レンダラーの `#include <part:lite_out>` を入れるシェーダーは、すべてこの順にします。

```glsl
#include <part:frag_h>

uniform sampler2D uEnvMap;

#include <module:common>
#include <module:light>
#include <module:pmrem>
#include <part:lite_h>
```

### `//[` と `//]` を書かない

`//[` と `//]` は、shader_minifier に「この間を書き換えない」と伝える印です。コメントの中に書くと、その間の名前だけが書き換えられず、宣言した側の名前と合わなくなります。

::: warning 注意
プロパティ名とシェーダーの書き換えは、player ビルドで初めて問題が見えることがあります。コンポーネントやシェーダーを変えたら、[player ビルドを作る](./player-build)の手順で `out.html` を HTTP で配信して開き、エディタと同じように再生されるかを確かめます。
:::

## 関連ページ

- [player ビルドを作る](./player-build): `out.html` を出力して、配信して確かめる手順です。
- [軽量レンダラーを使う](./lite-renderer): G バッファを使わないレンダラーで、コードを減らします。
- [シェーダーを書く](./shader): シェーダーのファイルと `#include` の書き方です。
