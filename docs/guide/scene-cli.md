# シーン CLI で編集する

シーン CLI（`orengine-cli`）を使うと、ターミナルからエディタのシーンを調べ、エンティティ・コンポーネント・フィールド・キーフレームを編集できます。結果は JSON で返るので、Claude Code などのコーディングエージェントにも編集させられます。

## 1. コマンドを登録する

作品のリポジトリの `package.json` に、次の `bin` を追加します。

```json
{
  "bin": {
    "orengine-cli": "orengine/scripts/cli/bin.js"
  }
}
```

`npx orengine-cli` で、作品のリポジトリのルートから実行できるようになります。追加でインストールするものはありません。

## 2. エディタを開いてつなぐ

`npm run dev` でエディタを開いた状態で、次のコマンドを実行します。

```bash
npx orengine-cli status
```

シーン CLI は、立っている開発サーバーのうち、最後に操作したエディタのタブにつなぎます。`status` は、つないだ先のシーンの名前・選択中のエンティティ・再生時刻・未保存の変更があるかを返します。どこにつないだかは、毎回ターミナルに1行で表示されます。

## 3. シーンを調べる

| コマンド | 内容 |
| --- | --- |
| `npx orengine-cli tree` | すべてのエンティティの名前のパス・ワールド座標・向き・コンポーネント |
| `npx orengine-cli get Root/Camera` | エンティティのフィールドと、付いているコンポーネントのフィールドの値 |
| `npx orengine-cli get Root/Camera Camera --field fov` | 1つのフィールドの値だけ |
| `npx orengine-cli components` | 登録されているコンポーネントの名前と、フィールドの既定値・選択肢 |
| `npx orengine-cli errors` | シェーダーのエラーと、コンソールに出たエラー |

エンティティは、ルートのエンティティの名前から始まるパス（`Root/Camera`）か uuid で指定します。パスの大文字と小文字は区別されます。ルートの名前はシーンごとに違うので、`tree` の先頭のパスで確かめます。

## 4. シーンを編集する

次のコマンドは、`Root` の下に `KeyLight` を追加し、`Light` を付けて、位置と強さを設定します。

```bash
npx orengine-cli add-entity Root --name KeyLight
npx orengine-cli add-component Root/KeyLight Light
npx orengine-cli set Root/KeyLight position 3,3,3
npx orengine-cli set Root/KeyLight Light intensity 2
```

| コマンド | 内容 |
| --- | --- |
| `add-entity <親> --name <名前>` | コンポーネントの無いエンティティを追加します。名前が兄弟とぶつかると `Name.001` のように番号が付くので、返ったパスを使います。 |
| `remove-entity <エンティティ>` | エンティティを子ごと削除します。 |
| `reparent <エンティティ> <親>` | 親を付け替えます。ワールド座標は変わりません。 |
| `add-component <エンティティ> <コンポーネント>` | コンポーネントを付けます。 |
| `remove-component <エンティティ> <コンポーネント>` | コンポーネントを外します。 |
| `set <エンティティ> [<コンポーネント>] <フィールド> <値>` | フィールドの値を設定します。 |
| `undo` / `redo` | 操作を取り消す・やり直します。 |

`set` の値は、フィールドの型に合わせて書きます。

| フィールドの型 | 値の書き方 |
| --- | --- |
| 数値 | `2` |
| ベクトル・色 | `3,3,3` か `[3,3,3]` |
| 真偽値 | `true` / `false` |
| 選択 | 選択肢の値 |
| エンティティ | 対象の uuid。`null` で外します。 |

`euler` の値はラジアンです。`position` は親からの相対の位置です。

### 保存と取り消し

書き込むコマンドは、実行するたびにシーンのファイルへ保存します。Ctrl+S を押す必要はありません。タブに未保存の変更があれば、それも一緒に保存されます。

書き込みはエディタの操作と同じ履歴に入るので、エディタで Ctrl+Z を押しても取り消せます。保存の後、書き込んだタブ以外のエディタのタブは読み込み直されます。

### まとめて実行する

`batch` は、1行に1つずつ書いたコマンドを順に実行します。途中で失敗すると、それまでの書き込みをすべて取り消します。成功すると、全体が取り消し1回分にまとまり、保存も1回になります。

```bash
npx orengine-cli batch <<'EOF'
add-entity Root --name Box
add-component Root/Box SampleCube
set Root/Box position 0,1,0
EOF
```

`SampleCube` は、`init.ts` が作成するサンプルのコンポーネントです。

## 5. キーフレームを打つ

`key-insert` は、指定した時刻（秒）にキーを打ちます。`--value` を省くと、フィールドの今の値で打ちます。初めてキーを打つエンティティには、`Animation` が自動で付きます。

```bash
npx orengine-cli key-insert Root/Box position --time 0 --value 0,0,0
npx orengine-cli key-insert Root/Box position --time 2 --value 0,3,0
npx orengine-cli key-insert Root/KeyLight Light intensity --time 1 --value 5
```

- 時刻は、Timeline パネルの `fps` のコマにそろえられます。
- `position` のような数値の配列は、要素ごとに別のカーブになります。要素1つだけに打つときは `position/1`（y）のように番号を付けます。
- `key-delete <エンティティ> [<コンポーネント>] <フィールド> --time <秒>` でキーを消します。
- `curves` でカーブの一覧を、`curve-get <カーブの ID>` でカーブのキーを JSON で見られます。

Blender から BLidge で送ったアニメーションのキーは編集できません。

## 6. 画像で確かめる

`shot` は、シーンのカメラから見た描画を PNG に書き出します。

```bash
npx orengine-cli shot tmp/shot/a.png
npx orengine-cli shot tmp/shot/b.png --time 2
npx orengine-cli shot tmp/shot/c.png --from 0,3,5 --to 0,0,0 --size 960x540
```

| オプション | 内容 |
| --- | --- |
| `--time <秒>` | その時刻の描画を書き出します。省くと、タブの今の時刻で書き出します。 |
| `--camera <エンティティ>` | そのエンティティのカメラから見ます。 |
| `--from x,y,z --to x,y,z` | `--from` の位置から `--to` の位置を見る一時的なカメラで描きます。 |
| `--size <幅>x<高さ>` | 書き出す大きさです。省くと、エディタの出力の解像度で書き出します。 |

タブの選択・エディタのカメラ・再生時刻は変わりません。書き出した画像が一色（真っ黒など）のときは、ターミナルに知らせが表示されます。

## 7. シーンを切り替える

| コマンド | 内容 |
| --- | --- |
| `scenes` | シーンの一覧と、タブが開いているシーン |
| `scene-create <名前> [--from <シーン>] [--open]` | シーンを作成します。`--from` でそのシーンを複製し、`--open` で作成したシーンを開きます。 |
| `scene-open <名前>` | タブで開くシーンを切り替えます。 |
| `scene-delete <名前>` | シーンを削除します。開いているシーンは削除できません。 |

シーン CLI が編集するのは、タブが今開いているシーンです。別のシーンを編集するときは、先に `scene-open` で切り替えます。未保存の変更があるタブでは `scene-open` は失敗するので、先に Ctrl+S で保存します。

## エディタを開いていないとき

エディタのタブが無いときは、シーン CLI が Playwright の Chromium でエディタを開き、コマンドを1つ実行して閉じます。この場合、`undo` と `redo` は使えません。macOS でだけ動きます。Chromium が無いときは、次のコマンドでインストールします。

```bash
(cd orengine && npx playwright install chromium)
```

開発サーバーも立っていないときは、シーン CLI が自分用の開発サーバーを 3400 番台のポートで起動します。10 分コマンドを受けないと閉じ、`npx orengine-cli dev stop` ですぐに閉じられます。このときは、`--project` で作品のプロジェクトを指定します。

```bash
npx orengine-cli status --project project
```

## Claude Code から使う

Claude Code に `npx orengine-cli` を実行させると、エディタを開いたまま、シーンの編集を頼めます。シーン CLI の書き込みはエディタの操作と同じ履歴に入るので、頼んだ編集はエディタの Ctrl+Z で取り消せます。

- `npx orengine-cli help` は、すべてのコマンドと引数の説明を表示します。Claude Code に最初に読ませると、使えるコマンドが分かります。
- `npx orengine-cli changes` は、シーン CLI が最後に書き込んでから、エディタの画面で変えた値を返します。手で調整した値を、Claude Code が次の編集の前に知ることができます。
- `shot` で書き出した PNG を Claude Code に読ませると、編集の結果を画像で確かめさせられます。

## 関連ページ

- [エンティティを組む](./entity): エディタの画面でエンティティを編集します。
- [キーフレームを打つ](./keyframe): エディタの画面でキーフレームを打ちます。
- [エディタの画面を使う](./editor): エディタのパネルと保存の仕組みです。
