# クイックスタート

立方体・ライト・カメラを置いたシーンを作り、立方体を回すコンポーネントを書いて、player ビルドで `out.html` に出力します。[インストール](./installation)を終え、`npm run dev` でエディタを開いた状態から始めます。

![speed を 2 にした Spin を付けた立方体のシーン](../images/quickstart-field.png)

*このページの手順で作るシーン*

## 1. 立方体・ライト・カメラを置く

Hierarchy パネルの `Root` を右クリックし、**Add Entity** から次の3つを追加します。

| 追加するもの | メニュー |
| --- | --- |
| 立方体 | Add Entity › Samples › SampleCube |
| ライト | Add Entity › Built-in › Light |
| カメラ | Add Entity › Built-in › Camera |

![Root の右クリックメニュー](../images/quickstart-add-entity.png)

*Root の右クリックメニューの Add Entity › Samples*

`SampleCube` は、`init.ts` が作成したサンプルのコンポーネントです。`SampleCube` を付けたエンティティには、立方体の `Mesh` が付きます。

追加したエンティティは、どれも原点に置かれます。Hierarchy パネルで `Camera` と `Light` を選び、Property パネルの `position` を次の値にします。数値の欄をクリックすると、値を入力できます。

| エンティティ | `position`（x, y, z） |
| --- | --- |
| `Camera` | 0, 0, 5 |
| `Light` | 2, 3, 4 |

`Camera` は -Z の方向を向いているので、z を 5 にすると原点の立方体が正面に映ります。`Light` の種類は、既定ではスポットライトです。

ビューポートにポインタを置いて Esc キーを押すと、エディタのカメラが `Camera` の位置と向きに合います。

Ctrl+S（macOS では Cmd+S）でシーンを保存します。シーンは `project/scenes/main.json` に保存されます。

![Camera の位置から見たシーン](../images/quickstart-scene.png)

*`Camera` の位置から見た立方体*

## 2. 立方体を回すコンポーネントを書く

次のファイルを作成します。タイムラインの時刻に合わせて、エンティティを Y 軸まわりに回すコンポーネントです。

```ts
// project/Resources/Components/Objects/Spin/index.ts
import * as MXP from 'maxpower';

// タイムラインの時刻に合わせて、エンティティを Y 軸まわりに回す
export class Spin extends MXP.Component {

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		this.entity.euler.y = event.timeCode;

	}

}
```

- `project/Resources/Components/<グループ>/<名前>/index.ts` で `MXP.Component` を継承したクラスを export すると、コンポーネントとして登録されます。登録名はクラス名です。
- `updateImpl` は毎フレーム呼ばれます。`event.timeCode` はタイムラインの時刻（秒）です。
- 回転の角度をタイムラインの時刻から決めているので、同じ時刻ではいつも同じ向きになります。

ファイルを保存すると、エディタが読み込み直されます。Hierarchy パネルで `SampleCube` を選び、Property パネルの **Add Component** から **Objects › Spin** を選びます。メニューの区分は、`Components/` の下のディレクトリ名です。

![Add Component のメニュー](../images/quickstart-add-component.png)

*Add Component のメニューの Objects › Spin*

Timeline パネルの ▶ を押すと、タイムラインが再生され、立方体が回ります。Ctrl+S でシーンを保存します。

## 3. フィールドを追加する

回る速さをエディタから変えられるようにします。`Spin` を次の内容に書き換えます。

```ts
// project/Resources/Components/Objects/Spin/index.ts
import * as MXP from 'maxpower';

// タイムラインの時刻に合わせて、エンティティを Y 軸まわりに回す
export class Spin extends MXP.Component {

	private speed = 1;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.field( "speed", () => this.speed, ( v: number ) => this.speed = v, { step: 0.1 } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		this.entity.euler.y = event.timeCode * this.speed;

	}

}
```

- `this.field( 名前, 値を返す関数, 値を設定する関数, オプション )` で登録した値は、フィールドとして Property パネルに表示され、シーンに保存されます。
- `step` は、数値の欄を横にドラッグしたときに値が変わる量の目安です。

ファイルを保存し、`SampleCube` を選びます。Property パネルの `Spin` に `speed` が表示されます。`speed` を 2 にして再生すると、立方体が2倍の速さで回ります。Ctrl+S でシーンを保存すると、`speed` の値は `project/scenes/main.json` に保存されます。

## 4. player ビルドで出力する

シーンを HTML ファイル1つに出力します。

```bash
npm run player:build
```

`project/dist/player/out.html` が作成されます。ログの最後に、圧縮する前と後の大きさが表示されます。

```text
Compressing the file...
Input size: 114,968 bytes
Output size: 31,785 bytes (27.647 %)
Done ✓
```

`Output size` が `out.html` の大きさです。64KB intro では、この値を 65,536 バイト以内に収めます。`out.html` には、シーンで使っているコンポーネント（ここでは `Light`・`Camera`・`SampleCube`・`Spin`）だけが含まれます。

`out.html` は、ファイルを直接ブラウザで開くと読み込みに失敗します。HTTP で配信して開きます。次のコマンドは、Python の HTTP サーバーで `project/dist/player/` を配信します。

```bash
python3 -m http.server --directory project/dist/player 8080
```

ブラウザで `http://localhost:8080/out.html` を開き、**Play** を押すと再生が始まります。**Full Screen** を押すと、全画面に切り替わります。

![out.html を開いたときの画面](../images/quickstart-player-start.png)

*`out.html` を開いたときの、Full Screen と Play のボタン*

## 次に読むページ

- [アップデート](./update): OREngine を新しいバージョンに上げる手順です。
