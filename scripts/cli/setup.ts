import childProcess from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SHADER_MINIFIER_URL, SHADER_MINIFIER_VERSION, shaderMinifierPath } from '../../host/ShaderMinifier/index.ts';

import { CliError } from './args.ts';

import type { AgentOptions } from '../../packages/orengine/editor/lib/AgentBridge/Protocol/index.ts';

// orengine setup: player ビルドの minify（shader_minifier と mono）と、シーン CLI の headless（Playwright の Chromium）に要るものを入れる。
// 入っているものは入れ直さない

const log = ( message: string ) => console.log( `[orengine] ${message}` );

// コマンドを端末に出力をつないで実行し、失敗したら止める。label はログに出す呼び方（省略時はコマンドそのもの）
const run = ( command: string, args: string[], label = `${command} ${args.join( ' ' )}` ) => {

	log( `$ ${label}` );

	const result = childProcess.spawnSync( command, args, { stdio: 'inherit' } );

	if ( result.error ) {

		throw new CliError( `${command} を実行できませんでした: ${result.error.message}` );

	}

	if ( result.status !== 0 ) {

		throw new CliError( `${label} が失敗しました（終了コード ${result.status}）` );

	}

};

// PATH にコマンドがあるか
const hasCommand = ( command: string ) => ! childProcess.spawnSync( command, [ '--version' ], { stdio: 'ignore' } ).error;

/*-------------------------------
	shader_minifier
-------------------------------*/

// shader_minifier.exe を動かす mono。無ければ macOS は Homebrew、Linux は apt-get で入れる
const setupMono = () => {

	if ( hasCommand( 'mono' ) ) {

		log( 'mono: 入っています' );
		return;

	}

	if ( process.platform === 'darwin' ) {

		if ( ! hasCommand( 'brew' ) ) {

			throw new CliError( 'mono を入れる Homebrew が見つかりません。https://brew.sh から入れてから、もう一度実行してください' );

		}

		run( 'brew', [ 'install', 'mono' ] );
		return;

	}

	run( 'sudo', [ 'apt-get', 'update', '-qq' ] );
	run( 'sudo', [ 'apt-get', 'install', '-y', '-qq', '--no-install-recommends', 'mono-devel' ] );

};

// shader_minifier.exe を版ごとの置き場へ取ってくる。途中で切れたファイルを入っていると見なさないよう、書き終えてから名前を付け替える
const setupShaderMinifier = async () => {

	const dest = shaderMinifierPath();

	if ( fs.existsSync( dest ) ) {

		log( `shader_minifier ${SHADER_MINIFIER_VERSION}: 入っています（${dest}）` );

	} else {

		log( `shader_minifier ${SHADER_MINIFIER_VERSION} を取ってきます: ${SHADER_MINIFIER_URL}` );

		const response = await fetch( SHADER_MINIFIER_URL );

		if ( ! response.ok ) {

			throw new CliError( `shader_minifier を取ってこられませんでした（HTTP ${response.status}）: ${SHADER_MINIFIER_URL}` );

		}

		const temp = `${dest}.download`;

		fs.mkdirSync( path.dirname( dest ), { recursive: true } );
		fs.writeFileSync( temp, Buffer.from( await response.arrayBuffer() ) );
		fs.renameSync( temp, dest );

		log( `shader_minifier ${SHADER_MINIFIER_VERSION} を置きました: ${dest}` );

	}

	run( 'mono', [ dest, '--version' ] );

};

/*-------------------------------
	Playwright
-------------------------------*/

// OREngine が固定している Playwright に合う Chromium を入れる。入っている版は playwright install が飛ばす
const setupChromium = () => {

	const playwrightCli = fileURLToPath( import.meta.resolve( '@playwright/test/cli' ) );

	run( process.execPath, [ playwrightCli, 'install', 'chromium' ], 'playwright install chromium' );

	log( 'Chromium: そろっています' );

};

/*-------------------------------
	実行
-------------------------------*/

export const runSetup = async ( args: string[], options: AgentOptions ) => {

	if ( args.length > 0 || Object.keys( options ).length > 0 ) {

		throw new CliError( 'setup は引数を取りません' );

	}

	if ( process.platform !== 'darwin' && process.platform !== 'linux' ) {

		throw new CliError( 'orengine setup は macOS と Linux に対応しています。Windows は shader_minifier.exe を取ってきて PATH に置き、npx playwright install chromium を実行してください' );

	}

	setupMono();
	await setupShaderMinifier();
	setupChromium();

	log( 'setup が終わりました' );

};
