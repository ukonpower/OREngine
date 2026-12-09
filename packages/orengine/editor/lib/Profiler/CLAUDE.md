# プロファイラー（描画の時間）

- エディタの Profiler パネルとシーン CLI の `profile` で、フレームの CPU の時間（工程ごと）とパスごとの GPU の時間を見る。集計は `editor/lib/Profiler` の1か所で、パネルと CLI は同じ数字を見る。`profile` の出力は `packages/orengine/editor/lib/AgentBridge/CLAUDE.md`
- 測るのは Profiler が動いている間だけ（`renderer.profiling` が 0 より大きい間）。レンダラーは1フレーム分ずつ `"gpuTimes"`（`GPUPassTime[]`）を、Engine は `"cpuTime"`（`CPUFrameTime`）を出す。どちらも DEV だけで、計測の部品（`GLTimer` / `GPUTimer`）は DEV のときだけ作るので player には入らない（クラスのメソッドは tree-shaking で消えないので、計測の処理を GLBackend / Renderer のメソッドに置かない）
- WebGL（`maxpower/webgl/backend/GLTimer`）: パスの前後で GPU の完了を待ち（1x1 の描画先を clear して readPixels）、CPU の時計で測る。何も描かずに待った時間を毎フレーム測って差し引く。Mac の Chrome（ANGLE の Metal）では `EXT_disjoint_timer_query_webgl2` の値に前の処理の分が足されて返り、パスごとに分けて測れないため。待つので測っている間は描画が遅くなる。待った時間は `gpuWait` に足し、Engine は CPU の時間をそれを除いた時計（`cpuClock`）で測る。区切りは `renderCamera`（`shadowMap/<ライト名>` か描画の種類）とポストプロセスの段（段の name）。入れ子は一番外だけを測る
- WebGPU（`maxpower/webgpu/Renderer/GPUTimer`）: フレームの encoder の `beginRenderPass` / `beginComputePass` を包み、パスの label を名前にして `timestampWrites` を付ける。Apple の GPU は続くパスを重ねて走らせるので、パスの時間は「前のパスまでの終わりより後に進めた分」にする（そのままの「終わり − 始まり」は足すとフレームより長くなる）
- パスの名前はバックエンドごとに違う（WebGL は `deferred`、WebGPU は `gBuffer` など）
