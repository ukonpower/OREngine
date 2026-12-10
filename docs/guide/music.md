# 曲を作る

`Music` コンポーネントを置くと、シェーダーで書いた楽器の音から曲を作り、タイムラインに合わせて鳴らせます。トラック・帯・ノートは Music パネルで編集します。

<OpenInEditor scene="music" />

## 1. Music パネルを開く

Timeline パネルと同じ枠にある **Music** タブを押します。Music パネルに、シーンの `Music` エンティティに付いた `Music` コンポーネントの曲が表示されます。

自分のプロジェクトで Music パネルが無いときは、パネルの枠のタブの並びの後ろにある **+** を押し、**Audio › Music** を選んで追加します。

Music パネルの上の段は、トラックと帯のタイムラインです。

- 左上の角に、曲の BPM とメトロノームのボタンがあります。
- 左の列は、トラックの見出しです。名前・ミュート（**M**）・ソロ（**S**）・鳴らし方（`Note` か `Code`）・音量（**Vol**）・パン（**Pan**）が並びます。
- 右のレーンに、帯が並びます。帯は、トラックの音が鳴る区間です。音は帯の中でだけ鳴り、帯の終わりで止まります。

## 2. 再生する

Timeline パネルの ▶ を押すと、タイムラインに合わせて曲が鳴ります。音が鳴らないときは、エディタの画面をクリックしてから、もう一度再生します。ブラウザは、ページを操作するまで音を鳴らさないためです。

Music パネルの上の目盛りをクリックすると、その位置へ再生位置が移ります。

## 3. 帯を編集する

`Kick` のトラックの帯をクリックして選びます。タイムラインの下の行に、選んだ帯の数値（`kick1`・`kick2`・`kick3`）が表示されます。帯の数値は帯ごとに4つまで持て、楽器はこの値で帯ごとに鳴り方を変えます。

帯は次の操作で編集します。操作は Music パネルの上で行います。

| 操作 | キー |
| --- | --- |
| 帯を選ぶ | クリック（Shift を押しながらで、選択に足す・選択から外す） |
| 帯を置く | 何も無い所をダブルクリック |
| 帯を動かす | 帯の真ん中をドラッグ。帯の頭は1拍ごとに合わさります |
| 帯を複製して動かす | Alt を押しながらドラッグ |
| 帯の長さを変える | 帯の右端をドラッグ |
| 帯の頭を削る | 帯の左端をドラッグ |
| 選んだ帯のすぐ後ろへ複製する | Ctrl+D（macOS では Cmd+D） |
| 帯を消す | Delete / Backspace |
| 選択を外す | Esc |
| 表示を動かす | 中ボタンでドラッグ |
| 横に拡大・縮小する | Ctrl を押しながら中ボタンでドラッグ |

1つのトラックの帯は重ねて置けます。重なった区間では、後に始まる帯が鳴ります。

## 4. ノートを編集する

`Bass` のトラックの帯をクリックします。Music パネルの下の段にピアノロールが表示され、帯の中のノートを編集できます。ピアノロールが表示されるのは、鳴らし方が `Note` のトラックの帯だけです。

| 操作 | キー |
| --- | --- |
| ノートを選ぶ | クリック（Shift を押しながらで、選択に足す・選択から外す） |
| 範囲で選ぶ | 何も無い所からドラッグ |
| 全部選ぶ / 選択を外す | Ctrl+A / Esc |
| ノートを置く | 何も無い所をダブルクリック、または Ctrl（macOS では Cmd）を押しながらクリック |
| ノートを動かす | ノートをドラッグ |
| ノートの長さを変える | ノートの右端をドラッグ |
| ノートを複製して動かす | Alt を押しながらドラッグ |
| 半音・1オクターブ上下に動かす | ↑ / ↓、Shift+↑ / ↓ |
| グリッド1つぶん前後に動かす | ← / → |
| 開始をグリッドに合わせる | Q |
| コピー・貼り付け | Ctrl+C / Ctrl+V（再生位置に貼ります） |
| ノートを消す | ノートをダブルクリック、または Delete / Backspace |

左上の **Grid** で、グリッドの細かさ（1/4・1/8・1/16・1/32・None）を選びます。1/4 が1拍です。

ノートを選んだときと、左の鍵盤をクリックしたときは、その音高で1音鳴ります。

## 5. トラックを足す

トラックの見出しの列の下にある **+** を押し、楽器を選びます。楽器と同じ名前のトラックが追加されます。

トラックの見出しを右クリックすると、楽器の変更と、トラックの削除ができます。名前をダブルクリックすると、名前を変えられます。

## 曲全体の設定

`Music` コンポーネントのフィールドで、曲全体の設定をします。

| フィールド | 説明 |
| --- | --- |
| `bpm` | 曲のテンポです。1小節は4拍です。曲の途中では変えられません。 |
| `tracks` | トラック・帯・ノートです。Music パネルで編集した内容が、ここに保存されます。 |
| `reverb/length` | 残響の長さ（秒）です。 |
| `reverb/wet` | 残響の量です。 |

- 曲の長さは、タイムラインの長さ（Timeline パネルの `duration`）です。
- `Music` は、シーンに1つだけ置きます。2つ目からは鳴りません。

## 楽器を作る

楽器は、1サンプルぶんの音を返す GLSL の関数です。`project/Resources/Library/Instruments/<楽器の名前>/` に `index.ts` と `index.glsl` を置くと、ディレクトリ名で登録され、Music パネルの **+** の一覧に表示されます。

`index.glsl` には、次のどちらか一方の関数だけを書きます。どちらを書いたかで、トラックの鳴らし方が決まります。

| 関数 | 鳴らし方 | 使う場面 |
| --- | --- | --- |
| `vec2 trackSound( Song s )` | `Code` | ドラムやパッドのように、帯の中の時刻だけで音を決めるとき |
| `vec2 noteSound( Note n, float t )` | `Note` | ピアノロールで置いたノートの音高で鳴らすとき |

返す `vec2` は左右の音です。楽器の側では、`Song`・`Note` の定義や `main` を書きません。

### 帯の時刻で鳴らす楽器

次の楽器は、拍の頭ごとにクリックを鳴らし、小節の頭だけ1オクターブ高くします。

```glsl
// project/Resources/Library/Instruments/Click/index.glsl
vec2 trackSound( Song s ) {

	// 拍の頭からの秒
	float t = fract( s.clipBeat ) * s.beatSec;

	float freq = 880.0;

	if ( mod( floor( s.clipBeat ), 4.0 ) < 0.5 ) {

		freq = 1760.0;

	}

	float o = sin( t * freq * 6.28318530718 ) * exp( - t * 60.0 );

	return vec2( o * 0.3 );

}
```

```ts
// project/Resources/Library/Instruments/Click/index.ts
import shader from './index.glsl';

import type { Instrument } from 'orengine/builtin';

const instrument: Instrument = { shader };

export default instrument;
```

`Song` には次の値が入っています。曲の頭からの時刻は入っていません。同じ帯は、どこに置いても同じ音になります。

| 名前 | 説明 |
| --- | --- |
| `s.beatSec` | 1拍の秒（60 / BPM） |
| `s.clipBeat` | 帯の中の拍。帯の頭で 0 から始まります |
| `s.clipParam` | 帯の数値（`vec4`）。書かれていない数値は 0 です |

### ノートで鳴らす楽器

次の楽器は、ノートの音高でキックを鳴らします。

```glsl
// project/Resources/Library/Instruments/KickNote/index.glsl
#include <module:common>

vec2 noteSound( Note n, float t ) {

	// 頭で周波数を高くし、すぐノートの音高へ落とす。位相は周波数を時間で積分したもの
	float phase = noteFreq( n.pitch ) * t + 6.0 * ( 1.0 - exp( - t * 40.0 ) );

	float o = sin( phase * TPI ) * exp( - t * 8.0 );
	o *= smoothstep( 0.0, 0.002, t );

	return vec2( o * 0.5 );

}
```

```ts
// project/Resources/Library/Instruments/KickNote/index.ts
import shader from './index.glsl';

import type { Instrument } from 'orengine/builtin';

const instrument: Instrument = { shader, maxNotes: 1, release: 0.4 };

export default instrument;
```

- `t` は、ノートが鳴り始めてからの秒です。
- `n.pitch` は MIDI の番号の音高（69 が 440Hz）、`n.length` はノートの長さ（秒）、`n.clipParam` はノートのある帯の数値です。
- `noteFreq( pitch )` は、音高を周波数にします。のこぎり波の `saw( x )` と、ノイズの `whiteNoise( x )` も使えます。

`Instrument` には次の値を書きます。

| 名前 | 説明 |
| --- | --- |
| `shader` | `index.glsl` を import したものです。 |
| `maxNotes` | 同時に鳴らせるノートの数です。省略すると 1 です。`noteSound` の楽器だけが使います。 |
| `release` | ノートが終わってからも鳴らし続ける秒です。省略すると 0 です。`noteSound` の楽器だけが使います。余韻の減り方は、`exp( - noteRelease( n, t ) * 8.0 )` のように `noteRelease` で書きます。 |
| `params` | 帯の数値の名前です（4つまで）。Music パネルには、名前を付けた数値だけが表示されます。 |

`index.glsl` を保存すると、その楽器のトラックの音だけが作り直されます。`trackSound` と `noteSound` の両方を書いた楽器と、コンパイルできない楽器は鳴りません。エラーはブラウザのコンソールに表示されます。

## 曲に合わせてオブジェクトを動かす

コンポーネントからは、`Music.instance` で今の曲を参照し、ノートや帯の情報を引けます。

| メソッド | 返す値 |
| --- | --- |
| `lastNote( トラック名, 時刻 )` | その時刻までに鳴り始めた最後のノート `{ since, pitch, length }`。`since` は鳴り始めてからの秒です。まだ鳴っていなければ `null` です。鳴らし方が `Code` のトラックでは、いつも `null` です。 |
| `currentClip( トラック名, 時刻 )` | その時刻に鳴っている帯 `{ since, params }`。`since` は帯の頭からの秒、`params` は帯の数値4つです。帯の外では `null` です。 |

次のコンポーネントは、`Kick` のトラックのノートが鳴るたびに、エンティティを大きくします。

```ts
// project/Resources/Components/Music/KickPulse/index.ts
import * as MXP from 'maxpower';
import { Music } from 'orengine/builtin/Components/Utility/Music';

// Kick のトラックのノートが鳴るたびに、エンティティを大きくする
export class KickPulse extends MXP.Component {

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		let pulse = 0;

		const music = Music.instance;

		if ( music ) {

			const note = music.lastNote( "Kick", event.timeCode );

			if ( note ) {

				pulse = Math.exp( - note.since * 8 );

			}

		}

		const scale = 1 + pulse * 0.5;

		this.entity.scale.set( scale, scale, scale );

	}

}
```

- `lastNote` が値を返すのは、鳴らし方が `Note` のトラックだけです。`Kick` のトラックには、上の `KickNote` のような `noteSound` の楽器を選びます。
- 時刻には `event.timeCode` を渡します。`Cloner` で複製したエンティティでは、遅らせた時刻が渡るので、複製が順番に動きます。
- `Music` は `orengine/builtin/Components/Utility/Music` から import します。`orengine/builtin` から import すると、player ビルドに builtin のコンポーネントがすべて含まれます。

鳴っている音のスペクトルは、シェーダーで `uMusicFreqTex` から読めます。マテリアルの `uniforms` に書かなくても、どのシェーダーでも次の宣言だけで読めます。

```glsl
// Music が置くスペクトル（256×1。左が低い周波数で、値は 0〜1）
uniform sampler2D uMusicFreqTex;
```

スペクトルは再生中の音から取るので、停止している間は最後の値のままです。

エディタのデモの次のシーンで、それぞれの使い方を試せます。

| シーン | 内容 |
| --- | --- |
| `music-lastNote` | ノートが鳴るたびに光る立方体を、`Cloner` で遅らせて並べています。 |
| `music-currentClip` | 鳴っている帯の数値で、立方体の色を変えています。 |
| `music-spectrum` | スペクトルの形に、板の上の辺を動かしています。 |

## player ビルドでの再生

player ビルドでは、読み込みの間に曲の音をすべて作ります。作っている間は、進み具合が読み込みのバーに表示されます。player ビルドには、シーンのトラックで使っている楽器だけが含まれます。

::: warning 注意
`Music` は WebGL のプロジェクトでだけ鳴ります。WebGPU のプロジェクトでは、置いても鳴らず、`Music.instance` の `lastNote`・`currentClip` はいつも `null` を返します。
:::

## 関連ページ

- [Music](../reference/components/music): `Music` コンポーネントのフィールドとメソッドです。
- [Instruments](../reference/library/instruments): 楽器のライブラリの書き方です。
- [サンプル](../samples/#音楽): 曲と、曲に合わせて動くオブジェクトのシーンです。
