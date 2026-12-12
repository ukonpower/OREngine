import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pathAliases } from '../../host/PathAliases/index.ts';

import { CliError } from './args.ts';

import type { AgentOptions } from '../../packages/orengine/editor/lib/AgentBridge/Protocol/index.ts';

// orengine sync: 作品のリポジトリの .orengine/tsconfig.json を書き出す。作品の tsconfig.json はこれを extends するだけにしておき、
// npm install の後（package.json の prepare）と dev / build の起動時に作り直すので、OREngine を入れ直したり置き場所を変えたりしても古くならない

// workspaces でリンクした submodule のときも、リンクではなく実体の場所を指す（定義へのジャンプで submodule のファイルを開くように）
const orengineRoot = fs.realpathSync( path.resolve( fileURLToPath( import.meta.url ), '../../..' ) );

// 作品のリポジトリの中の、orengine が書くファイルの置き場所（gitignore）。ほかの用途のファイルも置くので、丸ごと消さずに自分のファイルだけを書き換える
export const ORENGINE_DIR = '.orengine';

// --project を省いたときのプロジェクトディレクトリ（dev / build と同じ）
const DEFAULT_PROJECT_DIR = 'project';

// エンジンと同じ型の定義（OREngine の tsconfig.json の types）と、それを持つパッケージ
const TYPE_PACKAGES: { [ type: string ]: string } = {
	'@webgpu/types': '@webgpu/types',
	'node': '@types/node',
	'dom-mediacapture-transform': '@types/dom-mediacapture-transform',
	'dom-webcodecs': '@types/dom-webcodecs',
};

/*-------------------------------
	場所
-------------------------------*/

// 作品のリポジトリのルート: 実行した場所から上へたどり、最初に package.json があるディレクトリ（無ければ実行した場所）
export const findRepoRoot = () => {

	let dir = process.cwd();

	while ( ! fs.existsSync( path.join( dir, 'package.json' ) ) ) {

		const parent = path.dirname( dir );

		if ( parent === dir ) return process.cwd();

		dir = parent;

	}

	return fs.realpathSync( dir );

};

// node と同じく OREngine の場所から上へ node_modules をたどり、パッケージのディレクトリを探す
const findPackageDir = ( name: string ) => {

	let dir = orengineRoot;

	for ( ;; ) {

		const candidate = path.join( dir, 'node_modules', name );

		if ( fs.existsSync( path.join( candidate, 'package.json' ) ) ) return candidate;

		const parent = path.dirname( dir );

		if ( parent === dir ) return null;

		dir = parent;

	}

};

/*-------------------------------
	tsconfig
-------------------------------*/

// 型の定義を実際に入っている場所から探し、types と、それを引く typeRoots を返す
const resolveTypes = () => {

	const types: string[] = [];
	const typeRoots = new Set<string>();

	for ( const [ type, pkg ] of Object.entries( TYPE_PACKAGES ) ) {

		const dir = findPackageDir( pkg );

		if ( dir === null ) {

			console.warn( `[orengine] 型の定義 ${pkg} が見つからないので、.orengine/tsconfig.json の types から外します` );
			continue;

		}

		// typeRoots/<type> がパッケージのディレクトリになるよう、type の段数ぶん上を typeRoots にする
		let root = dir;

		for ( let i = 0; i < type.split( '/' ).length; i ++ ) root = path.dirname( root );

		types.push( type );
		typeRoots.add( root );

	}

	return { types, typeRoots: [ ...typeRoots ] };

};

const createTsconfig = ( outDir: string, projectDir: string ) => {

	// tsconfig のパスは、それを書いたファイルからの相対で解決される
	const rel = ( p: string ) => {

		const r = path.relative( outDir, p ).split( path.sep ).join( '/' );

		return r.startsWith( '.' ) ? r : './' + r;

	};

	// 型チェックでは描画方式を webgl に固定する（WebGPU のコンポーネントは maxpower/webgpu を直接 import する）
	const webgl = path.join( orengineRoot, 'packages/maxpower/webgl/index.ts' );

	const paths: { [ name: string ]: string[] } = {};

	for ( const alias of pathAliases( projectDir, { renderer: webgl, maxpower: webgl } ) ) {

		paths[ alias.name ] = [ rel( alias.path ) ];

	}

	const { types, typeRoots } = resolveTypes();

	return {
		// エンジンのソースも型チェックに入るので、エンジンの tsconfig.json と同じ設定にする（useDefineForClassFields はビルドの変換ともそろえる）
		compilerOptions: {
			target: 'ES2020',
			useDefineForClassFields: false,
			lib: [ 'ES2020', 'DOM', 'DOM.Iterable', 'ES2021' ],
			module: 'ESNext',
			skipLibCheck: true,
			moduleResolution: 'bundler',
			allowImportingTsExtensions: true,
			resolveJsonModule: true,
			isolatedModules: true,
			noEmit: true,
			jsx: 'react-jsx',
			strict: true,
			typeRoots: typeRoots.map( rel ),
			types,
			paths,
		},
		// global.d.ts がシェーダーファイルの import と vite/client の型を持つ
		include: [ rel( projectDir ), rel( path.join( orengineRoot, 'global.d.ts' ) ) ],
	};

};

// <作品のリポジトリ>/.orengine/tsconfig.json を書き出す。中身が変わらなければ書かない（エディタの TypeScript に読み直させない）。
// OREngine を直接開いているときは、手で書いている OREngine の tsconfig.json を使うので書かない
export const syncTsconfig = ( projectDir: string ) => {

	const repoRoot = findRepoRoot();

	if ( repoRoot === orengineRoot ) return false;

	const outDir = path.join( repoRoot, ORENGINE_DIR );
	const file = path.join( outDir, 'tsconfig.json' );
	const content = '// orengine sync が書き出すファイル（手で書き換えない）。作品の tsconfig.json から extends する\n'
		+ JSON.stringify( createTsconfig( outDir, projectDir ), null, '\t' ) + '\n';

	if ( fs.existsSync( file ) && fs.readFileSync( file, 'utf-8' ) === content ) return false;

	fs.mkdirSync( outDir, { recursive: true } );
	fs.writeFileSync( file, content );

	console.log( `[orengine] ${path.relative( process.cwd(), file ) || file} を書き出しました` );

	return true;

};

/*-------------------------------
	コマンド
-------------------------------*/

// orengine sync [--project <dir>]
export const runSync = ( args: string[], options: AgentOptions ) => {

	if ( args.length > 0 ) {

		throw new CliError( `sync は位置引数を取りません: ${args.join( ' ' )}（プロジェクトは --project <dir> で指定します）` );

	}

	for ( const name of Object.keys( options ) ) {

		if ( name !== 'project' ) throw new CliError( `sync に --${name} は使えません` );

	}

	let dir = DEFAULT_PROJECT_DIR;

	if ( options.project !== undefined ) {

		if ( typeof options.project !== 'string' ) {

			throw new CliError( '--project にはプロジェクトディレクトリのパスを渡してください' );

		}

		dir = options.project;

	}

	if ( findRepoRoot() === orengineRoot ) {

		console.log( '[orengine] OREngine の中では tsconfig.json を手で書いているので、.orengine/tsconfig.json は書き出しません' );
		return;

	}

	// npm install の prepare でも走るので、プロジェクトがまだ無くても止めずに書き出す
	const projectDir = path.resolve( process.cwd(), dir );

	if ( ! syncTsconfig( projectDir ) ) {

		console.log( '[orengine] .orengine/tsconfig.json は最新です' );

	}

};
