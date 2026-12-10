import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { build, createServer, InlineConfig } from 'vite';

import { readProjectConfig } from './ProjectConfig';
import { startOrengineServer, OrengineServerHandle } from './server/factory';
import { createDevConfig, createPlayerConfig, createStaticConfig } from './vite/configs';

import type { DevServerOwner } from './devServerRegistry';
import type { RendererName } from './vite/configs';
import type { ViteDevServer } from 'vite';

const orengineRoot = path.resolve( fileURLToPath( import.meta.url ), '../..' );


export interface HostRunOptions {
	projectDir: string;
	// dev / player / static で @or-scene が指すシーン名。省略時は main
	scene?: string;
	port?: number;
	apiPort?: number;
	basePath?: string;
	https?: { cert: Buffer | string; key: Buffer | string };
	// 描画方式の明示の上書き（headless で動かすとき・一時的に試すとき）。省略時は orengine.json の backend
	renderer?: RendererName;
	// dev 専用。意味は OrengineConfigOptions の同名の項目（host/vite/configs.ts）
	cacheDir?: string;
	devServerOwner?: DevServerOwner | null;
}

export interface DevHandle {
	vite: ViteDevServer;
	api: OrengineServerHandle;
	close: () => Promise<void>;
}

export const runDev = async ( opts: HostRunOptions ): Promise<DevHandle> => {

	// orengine.json が無い・不正なら、express を立てる前に止める
	readProjectConfig( opts.projectDir );

	const api = await startOrengineServer( {
		projectDir: opts.projectDir,
		port: opts.apiPort,
	} );

	// express は使用中なら別のポートへずれるので、vite の /api プロキシは実際に立ったポートへ向ける
	const vite = await createServer( createDevConfig( { ...opts, apiPort: api.port } ) as InlineConfig );
	await vite.listen();
	vite.printUrls();

	const close = async () => {

		await vite.close();
		await api.close();

	};

	const handleSignal = async () => {

		try {

			await close();

		} finally {

			process.exit( 0 );

		}

	};

	process.once( 'SIGINT', handleSignal );
	process.once( 'SIGTERM', handleSignal );

	return { vite, api, close };

};

// playerバンドルをビルドし、compeko で自己解凍 html（64k配布形式）にパックする
export const runBuildPlayer = async ( opts: HostRunOptions ) => {

	const result = await build( createPlayerConfig( opts ) as InlineConfig );

	const playerJs = path.join( opts.projectDir, 'dist/player/index.js' );
	const packedHtml = path.join( opts.projectDir, 'dist/player/out.html' );
	execFileSync( 'node', [ path.join( orengineRoot, 'tools/compeko.js' ), playerJs, packedHtml ], { stdio: 'inherit' } );

	return result;

};

export const runBuildStatic = async ( opts: HostRunOptions ) => {

	return build( createStaticConfig( opts ) as InlineConfig );

};
