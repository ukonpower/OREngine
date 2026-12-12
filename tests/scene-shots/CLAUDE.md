# シーンの撮影（scene-shots）

3D の描画・ポストプロセスの変化と、webgl / webgpu の違いをファイルで確かめる仕組み（#245）。

- `npm run scene-shots` で demo-webgl（webgl）と demo-webgpu（webgpu）の全シーン（`scenes/*.json`）を撮り、`tests/scene-shots/<シーン名>-webgl.png` / `<シーン名>-webgpu.png` に置く（git 管理）。直下に並べるので、名前順で同じシーンの webgl と webgpu が隣に並ぶ。片方の demo にしか無いシーンは1枚だけ。比較用のビューアーは無く、PNG の git の差分と隣の2枚で見比べる
- 撮り方は全シーン共通: 960x540、時刻 1 秒（`shot --time 1 --frames 60 --size 960x540` と同じ。0 秒から 1/60 秒ずつ 60 コマ進め、時間方向に積むパスを落ち着かせる）
- ローカルの Mac 専用（Metal で描くため。CI には載せない）。1回約10秒

## エンジンを変えたときの確かめ方
- 撮るシーン: シーン名は描画の機能ごと（`light-*` / `material-*` / `post-*` など）なので、変えた機能のシーンを `SCENES=` で絞って撮る。パイプライン・共有のシェーダーモジュール・ライティングのように多くのシーンに効く変更や、どこに効くか絞れない変更は全シーンを撮る
- 見比べ方: `git status tests/scene-shots` で書き換わった PNG を見る。変更前（`git show HEAD:<パス>` を scratchpad に書き出す）と変更後を両方開き、変化が意図どおりか判断する。真っ黒・描画の欠け・色や明るさのずれ・webgl と webgpu の食い違いがあれば直して撮り直す。`[scene-shots] <シーン名>（<バックエンド>）でエラーが出ています` の出力も見る（エラーがあっても撮影は失敗扱いにならない）
- 意図どおりの変化なら、書き換わった PNG は変更と一緒に残す。完了の報告には、撮ったシーンと、書き換わった PNG ごとの判断を書く

## 書き換えの条件
- Playwright の `toMatchSnapshot` と `updateSnapshots: 'changed'`（`playwright.config.ts`）。無い PNG は書き、許容誤差（`threshold: 0.1`・`maxDiffPixels: 100`。根拠は設定ファイルのコメント）を超えて変わった PNG だけを書き換える。GPU の誤差で画素は撮るたびに少し変わるが、誤差以内ならファイルに触れないので git の差分は出ない。誤差以内の差も含めて撮り直すときは `npm run scene-shots -- --update-snapshots=all`
- どちらの demo にも無くなったシーンは2枚とも、片方から消えたシーンはその PNG を消す（`<シーン名>-webgl.png` / `-webgpu.png` の形のファイルだけ）
- `SCENES=foo,bar`（カンマ区切り・完全一致）。撮るシーンが無いバックエンドは dev サーバーもブラウザも立てない。どちらの demo にも無い名前はエラーで止まる。古い PNG の削除は絞り込みに関係なく全シーンで判断する。環境変数で受けるのは、Playwright が CLI の位置引数を spec の絞り込みに使うため
- offline のコマ（shot・書き出し）で時刻が飛んだら環境マップの積算を捨てて積み直す（`maxpower` の `isOfflineTimeJump`。dev だけで player には入らない）。そのため同じシーンを撮り直すと同じ画素になる

## 内部の流れ

- 流れ（`tests/scene-shots/sceneShots.spec.ts`）: バックエンドごとに `runDev` で dev サーバーを立て、headless Chromium（`scripts/headlessEditor.ts` の `launchHeadlessEditor`。フラグはシーン CLI の headless と同じ）を開いたまま、`?agent-scene=<name>` 付きの URL でシーンを順に開き直し、AgentBridge の HTTP（`POST /__agent/shot` / `errors`）で撮る。終わったら（途中で失敗しても）ブラウザと dev サーバーを閉じる
  - 開き直したら、通信が落ち着く（`networkidle`）のを待ち、さらにページのフレームが30回まわるまで待ってから撮る。BLidge のシーンは通信の後も画像のデコードと 100ms のタイマーを挟んでからカメラを作り、初回はシェーダーのコンパイルでメインスレッドが塞がるため（CPU を 8 倍に絞った実測で、フレームを待たないと「displayOut のカメラがありません」で失敗する）
- ユーザーが別に `npm run dev` を立てていても衝突しない: ポートは webgl が 3300 / 3301、webgpu が 3310 / 3311 から空きを探す（ユーザーのタブがこの dev サーバーに繋がるとコマンドがそちらへ送られるので、既定の 3000 番台から離す）。dev サーバーの登録簿（`.orengine/dev-servers/`）には載せない（`runDev` の `devServerOwner: null`。シーン CLI の接続先の候補に入らないように）。vite の依存の事前バンドルは `node_modules/.vite-scene-shots/<バックエンド>` に分ける（`cacheDir`。プロジェクト・レンダラーの違う dev サーバーが同じ置き場を使うと、起動した側が作り直して入れ替え、動いている側の配信を壊すため）。シーンは開くだけで保存しないので、editor.json もシーンファイルも変わらない
