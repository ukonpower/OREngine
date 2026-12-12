# エディタの設定ファイル（editor.json / editor.local.json）

- `editor.json`（コミットする）はエディタの初期の配置（公開デモのパネル配置など）。サーバーは既定値として読むだけで書かない。出力に効く値は置かない（解像度はシーンのファイル、描画方式・タイトルは `orengine.json`。ルートの CLAUDE.md の「プロジェクトディレクトリ」）
- エディタが保存する状態（開いているシーン・選択・パネルの配置・ビューポートのカメラ・ループ範囲など、操作のたびに変わるもの）はすべて `editor.local.json`（gitignore）に書く。作品のコミットに毎回 editor.json の差分が乗らないようにするため
- エディタの状態は Ctrl+S を待たずに保存する（`editor/lib/EditorDataAutoSave`）。1 秒ごとに `editor.exportEditor()` を前回と比べ、変わっていれば `POST` する（オービット中のカメラのように変更の通知が出ないものもあるため）。タブを閉じる間際（`pagehide`）にも比べて `keepalive` で送る。`?agent-headless` のページと保存先の無いページ（`EditorPageStatic`）では書かない（headless は本人のタブより古い状態のまま開いていることがあるため）。Ctrl+S（`editor.save()`）もシーンと一緒に書く
- `GET /api/projects/<name>/editor` は editor.json を土台に editor.local.json を重ねて返し、`POST` は受け取ったものを全部 editor.local.json に書く（`routes/scene.ts`）。ただし `scene`（最後に開いたシーン）は `POST /editor/scene` だけが書き、`POST /editor` は今の値を残す（`?agent-scene=` で開いたタブの保存で変わらないように）
- 静的ビルド（`@or-editor`）は editor.json だけを読むので、公開デモの配置を変えるときは editor.json を直接書き換える
