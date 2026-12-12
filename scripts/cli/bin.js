#!/usr/bin/env node
// orengine の入口（package.json の bin）。本体は TypeScript なので tsx を読み込んでから実行する。
// tsx は OREngine の dependencies にあるので、npm 版でも submodule + workspaces 版でも、このファイルの場所から解決できる
import { register } from 'tsx/esm/api';

register();

await import( './index.ts' );
