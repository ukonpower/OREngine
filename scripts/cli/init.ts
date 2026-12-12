import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { WORK_DIR_NAME } from '../../host/WorkDir/index.ts';

import { CliError } from './args.ts';

import type { AgentOptions } from '../../packages/orengine/editor/lib/AgentBridge/Protocol/index.ts';

// orengine init [<dir>]: 作品のリポジトリの雛形（project/・package.json・tsconfig.json・.gitignore）を作る。既にあるファイルは上書きしない

const orengineRoot = path.resolve( fileURLToPath( import.meta.url ), '../../..' );
const templateDir = path.join( orengineRoot, 'host/template/project' );

/*-------------------------------
	雛形
-------------------------------*/

// テンプレートを再帰コピーしつつ {{KEY}} 形式のプレースホルダを置換する
const copyDir = ( src: string, dst: string, replacements: Record<string, string> ) => {

	fs.mkdirSync( dst, { recursive: true } );

	for ( const entry of fs.readdirSync( src, { withFileTypes: true } ) ) {

		const s = path.join( src, entry.name );
		const d = path.join( dst, entry.name );

		if ( entry.isDirectory() ) {

			copyDir( s, d, replacements );

		} else {

			let content = fs.readFileSync( s, 'utf-8' );

			for ( const [ k, v ] of Object.entries( replacements ) ) {

				content = content.split( `{{${k}}}` ).join( v );

			}

			fs.writeFileSync( d, content );

		}

	}

};

const orenginePackage = () => JSON.parse( fs.readFileSync( path.join( orengineRoot, 'package.json' ), 'utf-8' ) );

// orengine は入れた OREngine と同じ版を git 依存で指す。typescript は OREngine の devDependencies で作品側には入らないので、型チェック（npx tsc）用に同じ指定で入れる
const packageJson = ( name: string ) => {

	const pkg = orenginePackage();

	return {
		name,
		private: true,
		scripts: {
			dev: 'orengine dev',
			build: 'orengine build',
			'build:editor': 'orengine build --editor',
			prepare: 'orengine sync',
		},
		devDependencies: {
			orengine: `github:ukonpower/OREngine#v${pkg.version}`,
			typescript: pkg.devDependencies.typescript,
		},
	};

};

const GITIGNORE = [
	'node_modules',
	'dist',
	`${WORK_DIR_NAME}/`,
	'.env.local',
	// エディタの操作の状態（開いているシーン・選択・パネルの配置など）
	'editor.local.json',
	// シェーダーの minify の作業ファイル（ShaderBuilder が実行した場所に書く）
	'tmp',
	// player ビルドに含まれたコードの内訳（rollup-plugin-visualizer が実行した場所に書く）
	'stats.html',
	'',
].join( '\n' );

/*-------------------------------
	コマンド
-------------------------------*/

export const runInit = ( args: string[], options: AgentOptions ) => {

	if ( args.length > 1 ) {

		throw new CliError( `init に渡せるディレクトリは1つです: ${args.join( ' ' )}` );

	}

	const option = Object.keys( options )[ 0 ];

	if ( option !== undefined ) {

		throw new CliError( `init に --${option} は使えません` );

	}

	const root = path.resolve( process.cwd(), args[ 0 ] ?? '.' );
	// package.json の name に使えない文字（大文字・空白など）を置き換える
	const name = path.basename( root ).toLowerCase().replace( /[^a-z0-9._-]/g, '-' );

	fs.mkdirSync( root, { recursive: true } );

	const skipped: string[] = [];

	const create = ( file: string, write: ( target: string ) => void ) => {

		const target = path.join( root, file );

		if ( fs.existsSync( target ) ) {

			skipped.push( file );
			return;

		}

		write( target );
		console.log( `[orengine] created: ${file}` );

	};

	// 描画方式は作った後に project/orengine.json の backend で変える
	create( 'project', ( target ) => copyDir( templateDir, target, { PROJECT_NAME: path.basename( root ), BACKEND: 'webgl' } ) );
	create( 'package.json', ( target ) => fs.writeFileSync( target, JSON.stringify( packageJson( name ), null, 2 ) + '\n' ) );
	create( 'tsconfig.json', ( target ) => fs.writeFileSync( target, JSON.stringify( { extends: `./${WORK_DIR_NAME}/tsconfig.json` }, null, 2 ) + '\n' ) );
	create( '.gitignore', ( target ) => fs.writeFileSync( target, GITIGNORE ) );

	for ( const file of skipped ) {

		console.log( `[orengine] skip: ${file} があるので書きません` );

	}

	// 既にあった package.json・tsconfig.json に、雛形と同じ設定が無ければ足し方を案内する
	if ( skipped.includes( 'package.json' ) ) {

		const scripts = JSON.parse( fs.readFileSync( path.join( root, 'package.json' ), 'utf-8' ) ).scripts ?? {};
		const missing = Object.entries( packageJson( name ).scripts ).filter( ( [ key ] ) => scripts[ key ] === undefined );

		if ( missing.length > 0 ) {

			console.log( `[orengine] package.json の scripts に次を足してください:\n${JSON.stringify( Object.fromEntries( missing ), null, 2 )}` );

		}

	}

	if ( skipped.includes( 'tsconfig.json' ) && ! fs.readFileSync( path.join( root, 'tsconfig.json' ), 'utf-8' ).includes( `${WORK_DIR_NAME}/tsconfig.json` ) ) {

		console.log( `[orengine] tsconfig.json を "extends": "./${WORK_DIR_NAME}/tsconfig.json" にしてください（中身は npx orengine sync が書き出します）` );

	}

	console.log( '' );
	console.log( '[orengine] next steps:' );

	if ( root !== process.cwd() ) {

		console.log( `  cd ${path.relative( process.cwd(), root )}` );

	}

	console.log( '  npm install' );
	console.log( '  npm run dev' );

};
