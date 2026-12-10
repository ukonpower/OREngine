# Instruments

[`Music`](../components/music) のトラックが鳴らす楽器です。楽器は、音を作る GLSL の `index.glsl` と、設定を書いた `index.ts` の組です。

<OpenInEditor scene="music" />

このシーンの曲のトラックは、それぞれプロジェクトに置いた楽器（`Kick`・`Bass` など）を鳴らしています。`Bass` と `Lead` はノートの楽器で、ほかはコードの楽器です。

## Metronome

OREngine に入っている楽器です。帯の中で、拍の頭ごとに短いクリックを鳴らします。小節の頭だけ、1オクターブ高い音になります。曲とタイムラインの拍がそろっているかを確かめるのに使います。

## 楽器を作る

楽器は、`project/Resources/Library/Instruments/<名前>/` に `index.ts` と `index.glsl` を置いて作ります。ディレクトリ名が楽器の名前になり、Music パネルでトラックを追加するときの楽器の一覧に表示されます。

楽器には、鳴らし方の違う2種類があります。`index.glsl` には、どちらか一方の関数だけを書きます。

| 種類 | 書く関数 | 鳴らし方 |
| --- | --- | --- |
| コードの楽器 | `vec2 trackSound( Song s )` | 帯の中の拍から音を作ります。リズムや、帯ごとに変える和音に使います。 |
| ノートの楽器 | `vec2 noteSound( Note n, float t )` | 帯の中に置いたノートを1つずつ鳴らします。メロディやベースに使います。 |

- どちらの関数も、左右の音を `vec2` で返します。
- 2つとも書いた楽器と、どちらも書いていない楽器のトラックは鳴りません。エラーは、`npm run dev` で開いたエディタのブラウザのコンソールに表示されます。
- 関数を呼ぶ `main` と、下の `Song`・`Note` などの定義は、OREngine が `index.glsl` の前後に足します。`index.glsl` には書きません。`common` などのシェーダーのモジュールは、`#include <module:common>` で読み込めます。

### コードの楽器

次の楽器は、帯ごとに根音を変えて三和音を鳴らします。帯の数値の1つ目を音量、2つ目を根音（C3 から半音いくつ上か）に使います。

```ts
// project/Resources/Library/Instruments/Chord/index.ts
import shader from './index.glsl';

import type { Instrument } from 'orengine/builtin';

// 帯ごとに根音を変えて三和音を鳴らす
const instrument: Instrument = { shader, params: [ 'gain', 'root' ] };

export default instrument;
```

```glsl
// project/Resources/Library/Instruments/Chord/index.glsl

// 左右で少しずらしたのこぎり波2本
vec2 voice( float time, float pitch ) {

	float freq = noteFreq( pitch );

	return vec2( saw( time * freq * 1.003 ), saw( time * freq * 0.997 ) );

}

vec2 trackSound( Song s ) {

	float root = 48.0 + s.clipParam.y;

	// 帯の頭で鳴らし直し、帯の中でゆっくり減る
	float t = s.clipBeat * s.beatSec;
	float env = exp( - t * 1.2 ) * smoothstep( 0.0, 0.02, t );

	vec2 o = voice( t, root );
	o += voice( t, root + 4.0 );
	o += voice( t, root + 7.0 );

	return o * env * s.clipParam.x * 0.06;

}
```

`trackSound` は帯の中でだけ呼ばれ、音は帯の終わりで切れます。`Song` には次の値が入ります。

| 名前 | 説明 |
| --- | --- |
| `s.beatSec` | 1拍の秒です。 |
| `s.clipBeat` | 帯の中の拍です。曲と同じ速さで進みます。帯の頭での値は、ふつうは 0 です。帯の左端を削ると、削った分だけ大きい値から始まります。 |
| `s.clipParam` | 帯の数値（`vec4`）です。帯ごとに鳴り方を変えるのに使います。書いていない数値は 0 です。 |

`Song` に曲の頭からの時刻はありません。楽器の音は帯の中の時刻だけで決まるので、帯をどこに置いても同じ音になります。

### ノートの楽器

次の楽器は、ノートの音高のキックを鳴らします。同時に鳴らすのは1つで、ノートが終わった後も 0.4 秒鳴らします。

```ts
// project/Resources/Library/Instruments/KickNote/index.ts
import shader from './index.glsl';

import type { Instrument } from 'orengine/builtin';

// ノートで鳴らすキック。同時に鳴らすのは1つで、ノートが終わってから 0.4 秒まで鳴らす
const instrument: Instrument = { shader, maxNotes: 1, release: 0.4 };

export default instrument;
```

```glsl
// project/Resources/Library/Instruments/KickNote/index.glsl
// ノートで鳴らすキック。音高はノートの音高（36 = C2 あたりが低いキック）

#include <module:common>

vec2 noteSound( Note n, float t ) {

	// 頭で周波数を高くし、すぐノートの音高へ落とす。位相は周波数を時間で積分したもの
	float phase = noteFreq( n.pitch ) * t + 6.0 * ( 1.0 - exp( - t * 40.0 ) );

	float o = sin( phase * TPI ) * exp( - t * 8.0 );
	o *= smoothstep( 0.0, 0.002, t );

	return vec2( o * 0.5 );

}
```

`noteSound` はノート1つ分の音を返します。`t` はノートが鳴り始めてからの秒です。`Note` には次の値が入ります。

| 名前 | 説明 |
| --- | --- |
| `n.pitch` | 音高です。MIDI の番号で、69 が A4（440Hz）です。 |
| `n.length` | ノートの長さ（秒）です。帯の終わりからはみ出したノートは、帯の終わりで切った長さです。 |
| `n.clipParam` | ノートのある帯の数値（`vec4`）です。 |

- ノートごとの強さ（ベロシティ）はありません。強弱は、帯の数値か、楽器の中の計算で付けます。
- 同時に鳴っているノートが `maxNotes` を超えると、一番早く鳴り始めたノートをそこで切ります。

### index.ts の項目

`index.ts` は、次の項目を持つ `Instrument` を `export default` します。

| 項目 | 説明 |
| --- | --- |
| `shader` | `index.glsl` を import した文字列です。 |
| `maxNotes` | ノートの楽器が同時に鳴らせるノートの数です。省略すると 1 です。数を増やすと、音を作る計算が増えます。 |
| `release` | ノートが終わった後も鳴らし続ける秒です。省略すると 0 です。この間の減り方は、`noteRelease( n, t )` で書きます。 |
| `params` | 帯の数値（`clipParam` の x・y・z・w）の名前です。4つまで書けます。Music パネルには、名前を付けた数値だけが表示されます。 |

`maxNotes` と `release` は、ノートの楽器だけが使います。`Instrument` の型は `import type` で読みます。型だけの import は player ビルドに含まれません。

### 使える関数

`index.glsl` では、次の関数を使えます。

| 関数 | 説明 |
| --- | --- |
| `float noteFreq( float pitch )` | MIDI の音高の周波数を返します。 |
| `float saw( float x )` | のこぎり波です。`x` は周期の数（周波数 × 秒）で、-1〜1 を返します。 |
| `float whiteNoise( float x )` | 0〜1 の擬似乱数です。同じ `x` には同じ値を返します。 |
| `float noteRelease( Note n, float t )` | ノートが終わってからの秒を返します。ノートが鳴っている間は 0 です。ノートの楽器だけで使えます。余韻は `exp( - noteRelease( n, t ) * 8.0 )` のように書きます。 |

## 楽器を編集する

- `npm run dev` で開いたエディタでは、`index.glsl` を保存すると、その楽器を使うトラックの音だけを作り直します。
- player ビルドには、シーンのトラックが使っている楽器だけが含まれます。

## 関連ページ

- [Music](../components/music): 曲を鳴らすコンポーネントと、トラックの形です。
- [曲を作る](../../guide/music): Music パネルでトラック・帯・ノートを編集する手順です。
- [サンプル](../../samples/#音楽): 音楽のシーンです。
