import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PROJECT_BACKENDS, readProjectConfig } from '../host/ProjectConfig/index.ts';

import { ensureProjectExists } from './projectTemplate';

import type { ProjectBackend, ProjectConfig } from '../host/ProjectConfig/index.ts';
import type { RendererName } from '../host/vite/configs.ts';

const repoRoot = path.resolve( fileURLToPath( import.meta.url ), '../..' );

// 証明書のパスなど個人の環境に依存する ORENGINE_* を、git に載らない .env.local（.gitignore の *.local）から読む。
// シェルで指定した値が優先される（loadEnvFile は既存の環境変数を上書きしない）
const envLocalPath = path.resolve( repoRoot, '.env.local' );

if ( fs.existsSync( envLocalPath ) ) {

	process.loadEnvFile( envLocalPath );

}

/*-------------------------------
	設定解決
-------------------------------*/

// --project（cwd 基準。利用側リポジトリからの実行用）または ORENGINE_PROJECT からアクティブプロジェクトを決める
const resolveProject = () => {

	const flagIndex = process.argv.indexOf( '--project' );

	if ( flagIndex !== - 1 ) {

		const name = process.argv[ flagIndex + 1 ];

		if ( ! name ) {

			throw new Error( '--project requires a path' );

		}

		const projectDir = path.resolve( process.cwd(), name );

		return { projectName: path.basename( projectDir ), projectDir };

	}

	const name = process.env.ORENGINE_PROJECT || 'demo-webgl';

	const projectDir = path.resolve( repoRoot, name );

	return { projectName: path.basename( projectDir ), projectDir };

};

// ORENGINE_SCENE から @or-scene が指すシーンを決める（未指定なら host 側の既定 main）
const resolveScene = () => {

	return process.env.ORENGINE_SCENE || undefined;

};

// ORENGINE_RENDERER による描画方式の明示の上書き。未指定なら undefined で、orengine.json の backend を使う
const resolveRendererOverride = (): RendererName | undefined => {

	const name = process.env.ORENGINE_RENDERER;

	if ( ! name ) return undefined;

	if ( name !== 'webgl' && name !== 'webgpu' && name !== 'headless' ) {

		throw new Error( `unknown renderer: ${name} (expected webgl, webgpu or headless)` );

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

const cmd = process.argv[ 2 ];
if ( ! cmd ) {

	console.error( 'Usage: tsx scripts/run.ts <dev|player:build|editor:build>' );
	process.exit( 1 );

}

const { projectName, projectDir } = resolveProject();
const renderer = resolveRendererOverride();
const scene = resolveScene();

// 新しく作るプロジェクトの backend は、上書きで指定された描画方式（orengine.json に書けない headless なら webgl）
let templateBackend: ProjectBackend = 'webgl';

if ( PROJECT_BACKENDS.includes( renderer as ProjectBackend ) ) templateBackend = renderer as ProjectBackend;

ensureProjectExists( projectDir, projectName, templateBackend );

// orengine.json が無い・不正なら、直し方のメッセージだけを出して止める
let project: ProjectConfig;

try {

	project = readProjectConfig( projectDir );

} catch ( e ) {

	console.error( `[orengine] ${( e as Error ).message}` );
	process.exit( 1 );

}

const { runDev, runBuildPlayer, runBuildStatic } = await import( '../host/index.ts' );

console.log( `[orengine] project = ${projectName}` );

if ( scene ) {

	console.log( `[orengine] scene = ${scene}` );

}

if ( renderer ) {

	console.log( `[orengine] renderer = ${renderer}（ORENGINE_RENDERER）` );

} else {

	console.log( `[orengine] renderer = ${project.backend}（orengine.json）` );

}

if ( cmd === 'dev' ) {

	await runDev( { projectDir, renderer, scene, https: resolveHttps() } );

} else if ( cmd === 'player:build' ) {

	await runBuildPlayer( { projectDir, renderer, scene } );

} else if ( cmd === 'editor:build' ) {

	// CI等でサブパス配下（例: GitHub Pages の /OREngine/）へ配置するときは BASE_PATH で指定する
	await runBuildStatic( { projectDir, renderer, scene, basePath: process.env.BASE_PATH } );

} else {

	console.error( `unknown cmd: ${cmd}` );
	process.exit( 1 );

}
