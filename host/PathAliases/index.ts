import path from 'node:path';
import { fileURLToPath } from 'node:url';

// モジュール名と、その置き場所の表。vite の alias（host/vite/configs.ts）と、作品のリポジトリの
// .orengine/tsconfig.json の paths（scripts/cli/sync.ts）の両方をここから作り、ビルドと型チェックの解決先を食い違わせない

const orengineRoot = path.resolve( fileURLToPath( import.meta.url ), '../../..' );

// name が /* で終わるものは前方一致で、残りを path の * に入れる（tsconfig の paths と同じ書き方）
export type PathAlias = { name: string; path: string };

// 描画方式で変わる行き先。呼び出し側が絶対パスで渡す（vite は描画方式と軽量レンダラーで切り替え、tsconfig は webgl に固定する）
export type MaxpowerEntries = { renderer: string; maxpower: string };

export const DEFAULT_SCENE_NAME = 'main';

export const sceneFilePath = ( projectDir: string, scene?: string ) => {

	const name = scene ?? DEFAULT_SCENE_NAME;

	return path.join( projectDir, 'scenes', name + '.json' );

};

// プロジェクトのモジュール。scene は @or-scene が指すシーン名（省略時 main）
const projectAliases = ( projectDir: string, scene?: string ): PathAlias[] => [
	{ name: '@or-scene', path: sceneFilePath( projectDir, scene ) },
	// 全シーンのディレクトリ。static ビルドが import.meta.glob で全シーンを引く
	{ name: '@or-scenes/*', path: path.join( projectDir, 'scenes/*' ) },
	{ name: '@or-editor', path: path.join( projectDir, 'editor.json' ) },
	{ name: '@or-resources/*', path: path.join( projectDir, 'Resources/*' ) },
	// プロジェクトのエディタ拡張（パネル）。player ビルドのエントリからは辿られないので焼き込まれない
	{ name: '@or-project-editor/*', path: path.join( projectDir, 'editor/*' ) },
];

// エンジンのモジュール。vite は上から順に最初に当たったものを使うので、個別の名前を前方一致より先に並べる
const engineAliases = ( entries: MaxpowerEntries ): PathAlias[] => {

	const engine = ( p: string ) => path.join( orengineRoot, p );

	return [
		{ name: '@or-renderer', path: entries.renderer },
		{ name: 'orengine/player', path: engine( 'packages/orengine/player/index.ts' ) },
		{ name: 'orengine/react', path: engine( 'packages/orengine/react.tsx' ) },
		{ name: 'orengine/editor', path: engine( 'packages/orengine/editor/lib/index.ts' ) },
		{ name: 'orengine/core', path: engine( 'packages/orengine/core/index.ts' ) },
		{ name: 'orengine/maxpower', path: engine( 'packages/maxpower/webgl/index.ts' ) },
		{ name: 'orengine/glpower', path: engine( 'packages/glpower/index.ts' ) },
		{ name: 'orengine/mathpower', path: engine( 'packages/mathpower/index.ts' ) },
		{ name: 'orengine/basepower', path: engine( 'packages/basepower/index.ts' ) },
		{ name: 'orengine/uipower', path: engine( 'packages/uipower/src/index.ts' ) },
		{ name: 'orengine/*', path: engine( 'packages/orengine/*' ) },
		{ name: 'orengine', path: engine( 'packages/orengine/index.ts' ) },
		{ name: 'glpower', path: engine( 'packages/glpower' ) },
		{ name: 'mathpower', path: engine( 'packages/mathpower' ) },
		{ name: 'basepower', path: engine( 'packages/basepower' ) },
		{ name: 'uipower/*', path: engine( 'packages/uipower/src/*' ) },
		{ name: 'uipower', path: engine( 'packages/uipower/src' ) },
		// WebGPU プロジェクトのコンポーネントが自分のバックエンド API を直接 import するための口
		{ name: 'maxpower/webgpu', path: engine( 'packages/maxpower/webgpu' ) },
		{ name: 'maxpower', path: entries.maxpower },
	];

};

// プロジェクトとエンジンのモジュールの表（プロジェクトを先に並べる）
export const pathAliases = ( projectDir: string, entries: MaxpowerEntries, scene?: string ): PathAlias[] => [
	...projectAliases( projectDir, scene ),
	...engineAliases( entries ),
];
