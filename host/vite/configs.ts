import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import terser from '@rollup/plugin-terser';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, Plugin, UserConfig } from 'vite';

import { TONE_MAP_TYPES } from '../../packages/maxpower/core/Contracts/RenderViewContract';
import { readProjectConfig } from '../ProjectConfig';
import { WORK_ROOT } from '../WorkDir';

import { AgentBridge } from './plugins/AgentBridge';
import { PlayerRegistry } from './plugins/PlayerRegistry';
import { ProjectConfigWatch } from './plugins/ProjectConfigWatch';
import { ProjectWatchReload } from './plugins/ProjectWatchReload';
import { ShaderBuilder } from './plugins/ShaderBuilder';
import { TexLoader } from './plugins/TexLoader';
import { collectWgslIdentifiers, WgslLoader } from './plugins/WgslLoader';
import { collectJsonKeys, collectSceneUsage } from './sceneScan';

import type { DevServerOwner } from '../devServerRegistry';


const orengineRoot = path.resolve( fileURLToPath( import.meta.url ), '../../..' );
const appRoot = path.join( orengineRoot, 'host/app' );

export type RendererName = 'webgl' | 'webgpu' | 'headless';

export interface OrengineConfigOptions {
	projectDir: string;
	// @or-scene が指すシーン名（<projectDir>/scenes/<scene>.json）。player / static のバンドルに焼き込まれる
	scene?: string;
	basePath?: string;
	https?: { cert: Buffer | string; key: Buffer | string };
	port?: number;
	apiPort?: number;
	// 描画方式の明示の上書き（headless で動かすとき・一時的に試すとき）。省略時は orengine.json の backend
	renderer?: RendererName;
	// dev 専用。vite の依存の事前バンドルの置き場（省略時は作品のリポジトリの node_modules/.vite。vite の既定だと OREngine の package.json の隣になる）。
	// プロジェクトやレンダラーが違う dev サーバーが同じ置き場を使うと、起動した側が作り直して入れ替え、動いている側の配信を壊すため、
	// ユーザーの dev サーバーと同時に動かすもの（tests/scene-shots）は別の場所を渡す
	cacheDir?: string;
	// dev 専用。dev サーバーの登録簿（host/devServerRegistry）に載せるときの持ち主（省略時は user）。
	// null なら載せない。自分で立てた dev サーバーの URL を知っている呼び出し側（tests/scene-shots）が、orengine-cli の接続先の候補に入らないように
	devServerOwner?: DevServerOwner | null;
}

// ランタイムは BASE_PATH + '/xxx' の形で連結するため、define へ渡す値は末尾スラッシュを落とす
// （viteの base はスラッシュ終わりを要求するので、そちらは basePath をそのまま使う）
const defineBasePath = ( basePath?: string ) => JSON.stringify( ( basePath ?? '' ).replace( /\/+$/, '' ) );

export const DEFAULT_SCENE_NAME = 'main';

export const sceneFilePath = ( projectDir: string, scene?: string ) => {

	const name = scene ?? DEFAULT_SCENE_NAME;

	return path.join( projectDir, 'scenes', name + '.json' );

};

const projectAliases = ( projectDir: string, scene?: string ) => [
	{ find: /^@or-scene$/, replacement: sceneFilePath( projectDir, scene ) },
	// 全シーンのディレクトリ。static ビルドが import.meta.glob で全シーンを引く
	{ find: /^@or-scenes\//, replacement: path.join( projectDir, 'scenes' ) + '/' },
	{ find: /^@or-editor$/, replacement: path.join( projectDir, 'editor.json' ) },
	{ find: /^@or-resources\/(.*)$/, replacement: path.join( projectDir, 'Resources/$1' ) },
	// プロジェクトのエディタ拡張（パネル）。player ビルドのエントリからは辿られないので焼き込まれない
	{ find: /^@or-project-editor\/(.*)$/, replacement: path.join( projectDir, 'editor/$1' ) },
];

// maxpowerのエントリ。各バックエンドの index.ts が core + 自バックエンドを束ねる
const rendererPath: { [key in RendererName]: string } = {
	webgl: 'packages/maxpower/webgl/index.ts',
	webgpu: 'packages/maxpower/webgpu/index.ts',
	headless: 'packages/maxpower/headless/index.ts',
};

// 軽量レンダラーだけを束ねた webgl のエントリ（deferred・後処理・環境マップを含まない）
const LITE_RENDERER_PATH = 'packages/maxpower/webgl/lite/index.ts';

// player に焼き込むシーンが軽量レンダラーを指定しているか（シーンのファイルの rendererType。エディタの lib/RendererType と同じキー）。
// 軽量レンダラーは webgl にしか無いので、他のバックエンドでは指定を無視してふつうのレンダラーで描く
const isLiteScene = ( sceneJson: { rendererType?: unknown }, renderer: RendererName ) => {

	return renderer === 'webgl' && sceneJson.rendererType === 'lite';

};

// maxpower のエントリのパス。lite のときは @or-renderer・maxpower とも軽量のエントリへ向け、ふつうのレンダラーのコードが player に入らないようにする
const maxpowerEntryPath = ( renderer: RendererName, lite: boolean ) => {

	if ( lite ) {

		return path.join( orengineRoot, LITE_RENDERER_PATH );

	}

	return path.join( orengineRoot, rendererPath[ renderer ] );

};

// playerビルドへWebGPUコードが混入しないよう、レンダラーはビルド時のaliasで固定する
export const sharedResolve = ( projectDir: string, renderer: RendererName, scene?: string, lite: boolean = false ) => ( {
	alias: [
		...projectAliases( projectDir, scene ),
		{ find: /^@or-renderer$/, replacement: maxpowerEntryPath( renderer, lite ) },
		{ find: /^orengine\/player$/, replacement: path.join( orengineRoot, 'packages/orengine/player/index.ts' ) },
		{ find: /^orengine\/react$/, replacement: path.join( orengineRoot, 'packages/orengine/react.tsx' ) },
		{ find: /^orengine\/editor$/, replacement: path.join( orengineRoot, 'packages/orengine/editor/lib/index.ts' ) },
		{ find: /^orengine\/core$/, replacement: path.join( orengineRoot, 'packages/orengine/core/index.ts' ) },
		{ find: /^orengine\/maxpower$/, replacement: path.join( orengineRoot, 'packages/maxpower/webgl/index.ts' ) },
		{ find: /^orengine\/glpower$/, replacement: path.join( orengineRoot, 'packages/glpower/index.ts' ) },
		{ find: /^orengine\/mathpower$/, replacement: path.join( orengineRoot, 'packages/mathpower/index.ts' ) },
		{ find: /^orengine\/basepower$/, replacement: path.join( orengineRoot, 'packages/basepower/index.ts' ) },
		{ find: /^orengine\/uipower$/, replacement: path.join( orengineRoot, 'packages/uipower/index.ts' ) },
		{ find: /^orengine\/(.*)$/, replacement: path.join( orengineRoot, 'packages/orengine/$1' ) },
		{ find: /^orengine$/, replacement: path.join( orengineRoot, 'packages/orengine/index.ts' ) },
		{ find: /^glpower$/, replacement: path.join( orengineRoot, 'packages/glpower' ) },
		{ find: /^mathpower$/, replacement: path.join( orengineRoot, 'packages/mathpower' ) },
		{ find: /^basepower$/, replacement: path.join( orengineRoot, 'packages/basepower' ) },
		{ find: /^uipower\/(.*)$/, replacement: path.join( orengineRoot, 'packages/uipower/$1' ) },
		{ find: /^uipower$/, replacement: path.join( orengineRoot, 'packages/uipower' ) },
		// WebGPUプロジェクトのコンポーネントが自分のバックエンドAPIを直接importするための口
		{ find: /^maxpower\/webgpu$/, replacement: path.join( orengineRoot, 'packages/maxpower/webgpu' ) },
		{ find: /^maxpower$/, replacement: maxpowerEntryPath( 'webgl', lite ) },
	],
} );

// WGSL の <module:名前> の探し先。プロジェクト側を先に探すので、同名ならプロジェクトのモジュールが勝つ
export const wgslModuleDirs = ( projectDir: string ) => [
	path.join( projectDir, 'Resources/shaders' ),
	path.join( orengineRoot, 'packages/maxpower/webgpu/shaderModules' ),
];

// GLSL の一括 minify に入れるシェーダーの探し先。OREngine 全体を探すと、開いていない demo や tests のシェーダーまで
// 同じ回に混ざり、minifier が全ファイル通しで割り当てる名前が変わって player の出力が変わる
const shaderScanDirs = ( projectDir: string ) => [
	path.join( orengineRoot, 'packages' ),
	projectDir,
];

// クラスフィールドを useDefineForClassFields: false 相当で変換する。oxc は tsconfig が効かないファイル（node_modules の中・
// tsconfig の exclude にある demo）を define 方式で変換するので、置き場所によらずエンジンと作品のコードを同じ変換にそろえる。
// tsconfig が useDefineForClassFields: true（か ES2022 以上の target）を書いているとそちらが勝つので、作品の tsconfig も false にする（scripts/init.ts）
const sharedOxc = {
	typescript: { removeClassFieldsWithoutInitializer: true },
	assumptions: { setPublicClassFields: true },
};

export const sharedCss = () => ( {
	modules: {
		generateScopedName( name: string, filename: string, css: string ) {

			const dir = path.basename( path.dirname( filename ) );
			const hash = Buffer.from( css ).toString( 'base64' ).slice( 0, 5 );
			return `${dir}__${name}___${hash}`;

		},
	},
	preprocessorOptions: {
		// loadPaths: scss から `@use 'styles' as *` で uipower の共有 partial を参照するため
		// （相対パスは階層移動に弱い。package.json の typecheck の --load-path と一致させること）
		scss: { api: 'modern', loadPaths: [ path.join( orengineRoot, 'packages/uipower' ) ] },
	},
} );

// 描画方式。明示の上書き > orengine.json の backend。上書きしていても、orengine.json が無い・不正なら投げる
const resolveRenderer = ( opts: OrengineConfigOptions ): RendererName => {

	const backend = readProjectConfig( opts.projectDir ).backend;

	return opts.renderer ?? backend;

};

export const createDevConfig = ( opts: OrengineConfigOptions ): UserConfig => {

	const renderer = resolveRenderer( opts );

	let devServerOwner: DevServerOwner | null = 'user';

	if ( opts.devServerOwner !== undefined ) {

		devServerOwner = opts.devServerOwner;

	}

	return defineConfig( {
		root: appRoot,
		base: opts.basePath ?? '',
		publicDir: path.join( opts.projectDir, 'public' ),
		cacheDir: opts.cacheDir ?? path.join( WORK_ROOT, 'node_modules/.vite' ),
		server: {
			port: opts.port ?? 3000,
			host: '0.0.0.0',
			https: opts.https,
			fs: {
				allow: [ appRoot, orengineRoot, opts.projectDir ],
			},
			proxy: {
				'/api': `http://localhost:${opts.apiPort ?? 3001}`,
			},
		},
		build: {
			outDir: path.join( opts.projectDir, 'dist' ),
		},
		optimizeDeps: {
			entries: [
				path.join( appRoot, 'index.html' ),
				path.join( appRoot, 'static.html' ),
			],
			// 依存として node_modules の中に入ったとき、エンジンのソースを事前バンドルさせない（シェーダーのプラグインが通らず .glsl を JS として読んで落ちる）
			exclude: [ 'orengine', 'maxpower', 'glpower', 'mathpower', 'basepower', 'uipower', '@or-renderer' ],
			// 上で外したエンジンのソースは node_modules の中にあるので走査されず、そこから import される CJS の依存が見つからない。明示して事前バンドルさせる
			include: [ 'react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime' ],
		},
		resolve: sharedResolve( opts.projectDir, renderer, opts.scene ),
		oxc: sharedOxc,
		css: sharedCss(),
		plugins: [
			// WebGPUはsecure context必須のため、webgpu起動時はHTTPS（証明書は自動生成・キャッシュ）で立てる。
			// basic-ssl は server.https の cert/key を自己署名証明書で上書きするため、証明書が渡されたときは入れない
			...( renderer === 'webgpu' && ! opts.https ? [ basicSsl() ] : [] ),
			react(),
			ShaderBuilder( { scanDirs: shaderScanDirs( opts.projectDir ) } ),
			TexLoader(),
			WgslLoader( { moduleDirs: wgslModuleDirs( opts.projectDir ) } ),
			ProjectWatchReload( opts.projectDir ),
			// 上書きしているときは orengine.json の backend を使っていないので、書き換わっても知らせない
			...( opts.renderer ? [] : [ ProjectConfigWatch( opts.projectDir, renderer ) ] ),
			AgentBridge( {
				project: path.basename( opts.projectDir ),
				projectDir: opts.projectDir,
				renderer,
				owner: devServerOwner,
			} ),
		],
		define: {
			BASE_PATH: defineBasePath( opts.basePath ),
			__OR_PROJECT_NAME__: JSON.stringify( path.basename( opts.projectDir ) ),
		},
	} );

};

// glTF スキーマの型定義（GLTFLoader が読む JSON の形）から、プロパティ名を集める。
// glb の JSON は実行時に JSON.parse されるので元のキー名のままだが、ローダー側の json.nodes 等のアクセスは改名されて食い違う
const collectGltfJsonKeys = () => {

	const source = fs.readFileSync( path.join( orengineRoot, 'packages/maxpower/webgl/Loaders/GLTFLoader/gltf.d.ts' ), 'utf-8' );
	const keys = new Set<string>();

	for ( const match of source.matchAll( /^\s*'?(\w+)'?\??:/gm ) ) {

		keys.add( match[ 1 ] );

	}

	return keys;

};

// player バンドルの terser。WGSL は minify されず名前がそのまま残るため、uniform / varying / storage のように
// JS のプロパティ名をそのまま WGSL の名前として使う箇所が改名で食い違わないよう、WGSL に出てくる識別子は property mangle から外す。
// 識別子は WgslLoader の transform で集まるので、terser は全モジュールの変換が終わった renderChunk の時点で組み立てる
const playerTerser = ( reserved: string[], wgslIdentifiers: Set<string> ): Plugin => ( {
	name: 'player-terser',
	renderChunk( code, chunk, outputOptions ) {

		const plugin = terser( {
			keep_classnames: true,
			mangle: {
				properties: {
					// u[A-Z] は GLSL の uniform 名として文字列で渡るため、__ は __proto__ のような組み込みの名前を守るため外す
					regex: /^(?!(u[A-Z]|[A-Z_]+$|__)).*$/,
					reserved: [ ...reserved, ...wgslIdentifiers ],
				},
			},
			compress: {
				passes: 16,
				arguments: true,
				booleans_as_integers: true,
				drop_console: false,
				keep_fargs: false,
				module: true,
				pure_getters: true,
				unsafe: true,
				unsafe_math: true,
				unsafe_methods: true,
				unsafe_proto: true,
				unsafe_undefined: true,
			},
		} );

		// @rollup/plugin-terser の renderChunk はオブジェクト形式ではなく素の関数で定義されている
		const renderChunk = plugin.renderChunk as ( this: unknown, code: string, chunk: unknown, outputOptions: unknown ) => Promise<string>;

		return renderChunk.call( this, code, chunk, outputOptions );

	},
} );

export interface PlayerConfigOptions extends OrengineConfigOptions {
	entry?: string;
	outSubDir?: string;
}

export const createPlayerConfig = ( opts: PlayerConfigOptions ): UserConfig => {

	const project = readProjectConfig( opts.projectDir );
	const sceneJson = JSON.parse( fs.readFileSync( sceneFilePath( opts.projectDir, opts.scene ), 'utf-8' ) );

	const usage = collectSceneUsage( sceneJson );
	const playerRenderer = opts.renderer ?? project.backend;
	const playerLite = isLiteScene( sceneJson, playerRenderer );

	// 軽量レンダラーを使わない player では IS_FORWARD_LIT が define されないので、その分岐をシェーダーから落とす
	const playerUndefinedNames: string[] = [];

	if ( ! playerLite ) {

		playerUndefinedNames.push( 'IS_FORWARD_LIT' );

	}

	// トーンマップの式（tonemap.module.glsl の TONEMAP_<式>）は、シーンが選んだもの以外を落とす。
	// シーンが toneMap を切っていても選んだ式は残す（実行時に toneMap を入れ直してもシェーダーが組めるように）
	const playerToneMapType = sceneJson.renderer?.[ 'pipeline/toneMap/type' ] ?? 'aces';

	for ( const type of TONE_MAP_TYPES ) {

		if ( type !== playerToneMapType ) playerUndefinedNames.push( 'TONEMAP_' + type.toUpperCase() );

	}

	// バンドルに焼き込まれる blidge-scene.json のキーは、BLidge内のプロパティアクセスと食い違わないよう mangle から保護する
	const blidgeScenePath = path.join( opts.projectDir, 'public/blidge-scene.json' );
	const blidgeSceneKeys = fs.existsSync( blidgeScenePath )
		? collectJsonKeys( JSON.parse( fs.readFileSync( blidgeScenePath, 'utf-8' ) ) )
		: new Set<string>();

	const reserved = [
		'overrides',
		'side',
		'scene',
		...usage.componentNames,
		...usage.propKeys,
		...blidgeSceneKeys,
	];

	if ( usage.useGLTF ) reserved.push( ...collectGltfJsonKeys() );

	const wgslIdentifiers = new Set<string>();

	const entry = opts.entry ?? path.join( appRoot, 'src/player.ts' );
	const outDir = path.join( opts.projectDir, 'dist', opts.outSubDir ?? 'player' );

	return defineConfig( {
		root: appRoot,
		base: opts.basePath ?? '',
		publicDir: path.join( opts.projectDir, 'public' ),
		server: {
			port: opts.port ?? 3000,
			host: '0.0.0.0',
		},
		build: {
			outDir,
			emptyOutDir: true,
			minify: 'terser',
			rollupOptions: {
				input: { main: entry },
				output: { entryFileNames: 'index.js' },
				plugins: [ playerTerser( reserved, wgslIdentifiers ) ],
			},
		},
		resolve: sharedResolve( opts.projectDir, playerRenderer, opts.scene, playerLite ),
		oxc: sharedOxc,
		css: {
			preprocessorOptions: {
				scss: { api: 'modern' },
			},
		},
		plugins: [
			ShaderBuilder( { scanDirs: shaderScanDirs( opts.projectDir ), groupShaders: true, undefinedNames: playerUndefinedNames } ),
			TexLoader(),
			WgslLoader( {
				moduleDirs: wgslModuleDirs( opts.projectDir ),
				onSource: ( source ) => collectWgslIdentifiers( source, wgslIdentifiers ),
			} ),
			PlayerRegistry( { projectDir: opts.projectDir, usage } ),
			visualizer( { template: 'treemap', gzipSize: true } ),
		],
		define: {
			BASE_PATH: defineBasePath( opts.basePath ),
			__OR_PROJECT_TITLE__: JSON.stringify( project.title ),
		},
	} );

};

export interface StaticConfigOptions extends OrengineConfigOptions {
	input?: string;
	outSubDir?: string;
}

export const createStaticConfig = ( opts: StaticConfigOptions ): UserConfig => {

	const input = opts.input ?? path.join( appRoot, 'static.html' );
	const outDir = path.join( opts.projectDir, 'dist', opts.outSubDir ?? 'static' );

	return defineConfig( {
		root: appRoot,
		base: opts.basePath ?? '',
		publicDir: path.join( opts.projectDir, 'public' ),
		build: {
			outDir,
			emptyOutDir: true,
			rollupOptions: {
				input: { main: input },
			},
		},
		resolve: sharedResolve( opts.projectDir, resolveRenderer( opts ), opts.scene ),
		oxc: sharedOxc,
		css: sharedCss(),
		plugins: [
			react(),
			ShaderBuilder( { scanDirs: shaderScanDirs( opts.projectDir ) } ),
			TexLoader(),
			WgslLoader( { moduleDirs: wgslModuleDirs( opts.projectDir ) } ),
		],
		define: {
			BASE_PATH: defineBasePath( opts.basePath ),
			__OR_PROJECT_NAME__: JSON.stringify( path.basename( opts.projectDir ) ),
			// URL で ?scene= を指定しないときに開くシーン
			__OR_DEFAULT_SCENE__: JSON.stringify( opts.scene ?? DEFAULT_SCENE_NAME ),
		},
	} );

};
