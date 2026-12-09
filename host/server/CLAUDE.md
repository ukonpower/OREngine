# エディタの設定ファイル（editor.json / editor.local.json）

- 作品としてコミットする `editor.json` には出力の解像度（`resolution/width` / `resolution/height`。player・ギャラリーのビルドが読む）だけを書き、操作のたびに変わる状態（開いているシーン・選択・パネルの配置・ビューポートのカメラ・ループ範囲など）は `editor.local.json`（gitignore）に書く。作品のコミットに毎回 editor.json の差分が乗らないようにするため
- 分け方の正は `routes/scene.ts` の `SHARED_EDITOR_KEYS`。`GET /api/projects/<name>/editor` は editor.json を土台に editor.local.json を重ねて返し、`POST` はキーで振り分ける（editor.json は値が変わったときだけ書く）
- editor.json にある `resolution/*` 以外のキー（パネルの配置など）は、editor.local.json が無いときの既定値として読まれる。静的ビルド（`@or-editor`）は editor.json だけを読むので、公開デモの配置を変えるときは editor.json を直接書き換える
