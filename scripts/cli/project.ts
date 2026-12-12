import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { isProjectDir, projectConfigPath, readProjectConfig } from '../../host/ProjectConfig/index.ts';

import { CliError } from './args.ts';
import { syncTsconfig } from './sync.ts';

import type { AgentOptions } from '../../packages/orengine/editor/lib/AgentBridge/Protocol/index.ts';
import type { RendererName } from '../../host/vite/configs.ts';

// orengine dev / orengine build: プロジェクトの dev サーバーを立てる・ビルドする（host/runner.ts の runDev / runBuildPlayer / runBuildStatic）

const repoRoot = path.resolve( fileURLToPath( import.meta.url ), '../../..' );

// --project を省いたときに開く、実行した場所からのプロジェクトディレクトリ
const DEFAULT_PROJECT_DIR = 'project';

/*-------------------------------
	設定解決
-------------------------------*/

// 証明書のパスなど個人の環境に依存する ORENGINE_* を、git に載らない .env.local（.gitignore の *.local）から読む。
// シェルで指定した値が優先される（loadEnvFile は既存の環境変数を上書きしない）
const loadEnvLocal = () => {

	const envLocalPath = path.resolve( repoRoot, '.env.local' );

	if ( fs.existsSync( envLocalPath ) ) {

		process.loadEnvFile( envLocalPath );

	}

};

// --project（実行した場所から）、省略時は ./project。orengine.json が無ければ orengine init へ案内して止める
const resolveProjectDir = ( options: AgentOptions ) => {

	let dir = DEFAULT_PROJECT_DIR;

	if ( options.project === true ) {

		throw new CliError( '--project にはプロジェクトディレクトリのパスを渡してください' );

	}

	if ( typeof options.project === 'string' ) dir = options.project;

	const projectDir = path.resolve( process.cwd(), dir );

	if ( ! isProjectDir( projectDir ) ) {

		throw new CliError( `${projectConfigPath( projectDir )} がありません。npx orengine init でプロジェクトを作るか、--project <dir> で orengine.json のあるディレクトリを指定してください` );

	}

	return projectDir;

};

// ORENGINE_RENDERER による描画方式の明示の上書き。未指定なら undefined で、orengine.json の backend を使う
const resolveRendererOverride = (): RendererName | undefined => {

	const name = process.env.ORENGINE_RENDERER;

	if ( ! name ) return undefined;

	if ( name !== 'webgl' && name !== 'webgpu' && name !== 'headless' ) {

		throw new CliError( `ORENGINE_RENDERER は webgl / webgpu / headless のどれかです: ${name}` );

	}

	return name;

};

// ORENGINE_HTTPS_CERT / ORENGINE_HTTPS_KEY から dev サーバーの証明書を決める（未指定なら undefined で、webgpu 時は自己署名証明書を自動生成する）。
// mkcert 等の信頼済みルート CA で署名した証明書を渡せば、別ホストからでも証明書の警告が出ない
const resolveHttps = () => {

	const certPath = process.env.ORENGINE_HTTPS_CERT;
	const keyPath = process.env.ORENGINE_HTTPS_KEY;

	if ( ! certPath || ! keyPath ) {

		return undefined;

	}

	return { cert: fs.readFileSync( certPath ), key: fs.readFileSync( keyPath ) };

};

/*-------------------------------
	実行
-------------------------------*/

const PROJECT_OPTIONS: { [ command: string ]: string[] } = {
	dev: [ 'project' ],
	build: [ 'project', 'editor' ],
};

// dev / build を実行する。シーンは ORENGINE_SCENE（省略時は host 側の既定 main）
export const runProjectCommand = async ( command: 'dev' | 'build', args: string[], options: AgentOptions ) => {

	if ( args.length > 0 ) {

		throw new CliError( `${command} は位置引数を取りません: ${args.join( ' ' )}（プロジェクトは --project <dir> で指定します）` );

	}

	for ( const name of Object.keys( options ) ) {

		if ( ! PROJECT_OPTIONS[ command ].includes( name ) ) {

			throw new CliError( `${command} に --${name} は使えません` );

		}

	}

	if ( options.editor !== undefined && options.editor !== true ) {

		throw new CliError( `--editor は値を取りません: ${options.editor}` );

	}

	loadEnvLocal();

	const projectDir = resolveProjectDir( options );

	syncTsconfig( projectDir );

	const renderer = resolveRendererOverride();
	const scene = process.env.ORENGINE_SCENE || undefined;

	let project;

	try {

		project = readProjectConfig( projectDir );

	} catch ( e ) {

		throw new CliError( ( e as Error ).message );

	}

	// vite などを読み込むので、シーン CLI のコマンドでは読まない
	const { runDev, runBuildPlayer, runBuildStatic } = await import( '../../host/index.ts' );

	console.log( `[orengine] project = ${path.basename( projectDir )}（${projectDir}）` );

	if ( scene ) {

		console.log( `[orengine] scene = ${scene}` );

	}

	if ( renderer ) {

		console.log( `[orengine] renderer = ${renderer}（ORENGINE_RENDERER）` );

	} else {

		console.log( `[orengine] renderer = ${project.backend}（orengine.json）` );

	}

	if ( command === 'dev' ) {

		await runDev( { projectDir, renderer, scene, https: resolveHttps() } );

	} else if ( options.editor === true ) {

		// CI等でサブパス配下（例: GitHub Pages の /OREngine/）へ配置するときは BASE_PATH で指定する
		await runBuildStatic( { projectDir, renderer, scene, basePath: process.env.BASE_PATH } );

	} else {

		await runBuildPlayer( { projectDir, renderer, scene } );

	}

};
