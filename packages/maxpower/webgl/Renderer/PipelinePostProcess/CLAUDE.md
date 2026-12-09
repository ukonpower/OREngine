# HDR（露出・トーンマップ・ブルーム）

webgl（このディレクトリ）と webgpu（`packages/maxpower/webgpu/Renderer/PipelinePostProcess`）で同じ作りにしている。

- 後処理の流れはどちらのバックエンドも同じ: 露出（1x1）→ DoF / モーションブラー → ブルーム合成 → 露出 + トーンマップ + linear→sRGB（colorCollection）→ FXAA。トーンマップより前は HDR のまま
- 露出: ビューごとに後処理の先頭の露出のパス（webgl `shaders/exposure.fs` / webgpu `exposure.wgsl`）が倍率 2^EV を 1x1 のバッファに書き、ブルームの抽出と colorCollection はそこから読む（`uExposureTex`）。自動露出は、このパスに明るさを測って慣らす処理を足せば他のパスを変えずに済むようにしてある。フィールドは `pipeline/exposure/ev`（`PipelineConfig.exposure`）で、トーンマップを切っても掛かる
- トーンマップ: `pipeline/toneMap/type` で `aces`（既定）/ `agx` / `neutral` を選ぶ（`TONE_MAP_TYPES`）。webgl は `tonemap.module.glsl` の `toneMap()` を `TONEMAP_<式>` の define で選び（`Renderer/ToneMap` の `toneMapDefines`）、player はシーンが選んだ式以外の分岐を落とす（`host/vite/configs.ts` の `playerUndefinedNames`）。webgpu の `colorCollection.wgsl` は3つとも持ち、`pp.uToneMapType`（0 = なし、1〜 = `TONE_MAP_TYPES` の順）で選ぶ
- ブルーム: 露出を掛けた後の明るさを `pipeline/bloom/threshold` と比べ、超えた分に `brightness`（既定 0.1）を掛ける
- 軽量レンダラーの露出・トーンマップは `packages/maxpower/webgl/LiteRenderer/CLAUDE.md`
