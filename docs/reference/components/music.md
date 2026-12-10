# Music

シーンの曲を鳴らすコンポーネントです。トラックごとに楽器のシェーダーで音を作り、タイムラインに合わせて再生します。

<OpenInEditor scene="music" />

このシーンでは、`Music` エンティティに `Music` が付いていて、11 のトラックの曲が入っています。トラックと帯は Music パネルで編集します。

## フィールド

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `bpm` | 数値 | 120 | 曲のテンポです。1拍は 60 / `bpm` 秒で、1小節は4拍です。曲全体で1つの値です。 |
| `tracks` | 配列 | `[]` | トラックの一覧です。Music パネルで編集します。 |
| `reverb/length` | 数値 | 1.5 | 残響の長さ（秒）です。 |
| `reverb/wet` | 数値 | 1 | 残響の量です。0 にすると残響がなくなります。 |

`tracks` の1つのトラックは、`[ 名前, 楽器, 音量, パン, 帯 ]` の配列です。

| 要素 | 説明 |
| --- | --- |
| 名前 | トラックの名前です。下の `lastNote`・`currentClip` は、この名前でトラックを指定します。1つの曲の中で、同じ名前のトラックはありません。 |
| 楽器 | 鳴らす楽器の名前です。楽器は [Instruments](../library/instruments) で説明しています。 |
| 音量 | 1 で等倍です。 |
| パン | -1 で左、1 で右です。 |
| 帯 | トラックの中で音を鳴らす区間の一覧です。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `lastNote( name: string, time: number )` | トラック `name` で、時刻 `time`（秒）までに鳴り始めた最後のノートを返します。同じ時刻に鳴り始めた和音では、一番低い音を返します。ノートの楽器のトラックだけで使えます。コードの楽器のトラックと、まだノートが鳴り始めていないときは `null` を返します。 |
| `currentClip( name: string, time: number )` | トラック `name` で、時刻 `time`（秒）に鳴っている帯を返します。帯が重なっている区間では、実際に鳴っている帯を返します。帯の外では `null` を返します。 |

`lastNote` は次の値を返します。

| プロパティ | 説明 |
| --- | --- |
| `since` | ノートが鳴り始めてからの秒です。 |
| `pitch` | 音高です。MIDI の番号で、69 が A4（440Hz）です。 |
| `length` | ノートの長さ（秒）です。帯の終わりで切れたノートは、切れた後の長さです。 |

`currentClip` は次の値を返します。

| プロパティ | 説明 |
| --- | --- |
| `since` | 帯の頭からの秒です。 |
| `params` | 帯の数値4つの配列です。書いていない数値は 0 です。 |

## コードから使う

`Music.instance` は、シーンの `Music` です。シーンに `Music` が無いときは `null` です。`Music` は次のパスから import します。

```ts
import { Music } from 'orengine/builtin/Components/Utility/Music';
```

`orengine/builtin` から import すると、player ビルドに builtin のコンポーネントがすべて含まれ、`out.html` が大きくなります。

次のコンポーネントは、`Bass` トラックのノートが鳴り始めるたびに、エンティティを大きくしてから元の大きさに戻します。このシーンの `Bass` はノートの楽器のトラックです。

```ts
// project/Resources/Components/Objects/BassPulse/index.ts
import * as MXP from 'maxpower';
import { Music } from 'orengine/builtin/Components/Utility/Music';

// Bass トラックのノートが鳴り始めるたびに、エンティティを大きくしてから戻す
export class BassPulse extends MXP.Component {

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		let pulse = 0;

		const music = Music.instance;

		if ( music ) {

			const note = music.lastNote( "Bass", event.timeCode );

			if ( note ) {

				pulse = Math.exp( - note.since * 6 );

			}

		}

		const scale = 1 + pulse * 0.5;

		this.entity.scale.set( scale, scale, scale );

	}

}
```

次のコンポーネントは、`Kick` トラックの帯が鳴っている間だけ、エンティティを表示します。

```ts
// project/Resources/Components/Objects/KickVisible/index.ts
import * as MXP from 'maxpower';
import { Music } from 'orengine/builtin/Components/Utility/Music';

// Kick トラックの帯が鳴っている間だけ、エンティティを表示する
export class KickVisible extends MXP.Component {

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		let visible = false;

		const music = Music.instance;

		if ( music ) {

			const clip = music.currentClip( "Kick", event.timeCode );

			visible = clip !== null;

		}

		this.entity.visible = visible;

	}

}
```

- 時刻に `event.timeCode` を渡すと、[`Cloner`](./cloner) の複製の中では、複製ごとに遅らせた時刻で音を読みます。複製が順番に反応します。
- `delay/loop` を `false` にした `Cloner` の中で、遅らせた時刻がタイムラインの頭より前になるときは、どちらのメソッドも `null` を返します。

## スペクトル

`Music` は、鳴っている音のスペクトルを 256×1 のテクスチャにして、`uMusicFreqTex` という名前でどのシェーダーからも読めるようにします。マテリアルの `uniforms` に書く必要はありません。テクスチャの左が低い周波数で、値は 0〜1 です。

```glsl
uniform sampler2D uMusicFreqTex;
```

次の行は、頂点シェーダーで、板の横の位置（`outUv.x`）に合わせてスペクトルの低い方の半分を読みます。

```glsl
float level = texture( uMusicFreqTex, vec2( outUv.x * 0.5, 0.5 ) ).x;
```

- スペクトルは再生中だけ更新され、停止中は最後の値のままです。
- 全トラックと残響を混ぜた後の音から取ります。トラックごとのスペクトルはありません。
- `Cloner` の遅れは効きません。

## 動き

- `Music` はシーンに1つだけ置きます。2つ目からは鳴りません。
- WebGL のプロジェクトでだけ鳴ります。WebGPU のプロジェクトでは、置いても鳴らず、`lastNote`・`currentClip` は常に `null` を返し、`uMusicFreqTex` も作られません。
- 曲の長さは、タイムラインの長さです。
- 曲の音は、シーンを読み込むときにすべて作ります。player ビルドでは、読み込み中の進捗バーに曲の生成も含まれます。
- 作った音はメモリに置きます。1トラックで「曲の長さ（秒）× サンプリングレート × 8 バイト」を使います。158 秒の曲を 48kHz で作ると、1トラックで約 61MB です。
- ブラウザの自動再生の制限のため、音は、ページの上でクリックかキー入力をした後に鳴り始めます。player ビルドでは、Play ボタンを押したときに鳴り始めます。
- player ビルドには、シーンのトラックが使う楽器だけが含まれます。

## 関連ページ

- [曲を作る](../../guide/music): Music パネルでトラック・帯・ノートを編集する手順です。
- [Instruments](../library/instruments): 楽器の一覧と、楽器の作り方です。
- [サンプル](../../samples/#音楽): ノート・帯・スペクトルに合わせて絵を動かすシーンです。
