import fs from 'node:fs/promises';
import path from 'node:path';

import { createServer, type InlineConfig, type ViteDevServer } from 'vite';

import { createStaticConfig } from '../../host/vite/configs';

import type { Plugin } from 'vitepress';

// docs:dev のサイトで、エディタのデモを置くパス
export const EDITOR_DEMO_DEV_BASE = '/editor/';

// docs:dev のサーバーの /editor/ で、作業中のコードからエディタのデモ（static ビルドと同じ構成）を配信する。
// デプロイされた本番のデモは main のビルドなので、手元のドキュメントから開くとまだ入っていない変更（?scene= など）が反映されないため
export const editorDemoDev = ( projectDir: string ): Plugin => {

	let editor: Promise<ViteDevServer> | undefined;

	return {
		name: 'orengine-editor-demo-dev',
		apply: 'serve',
		configureServer( server ) {

			// エディタの vite は、最初に /editor/ が開かれたときに立てる。
			// HMR はドキュメントのサーバーのポートに相乗りする（パスが /editor/ の接続だけをエディタの vite が受ける）
			const getEditor = () => editor ??= createServer( {
				...createStaticConfig( { projectDir, basePath: EDITOR_DEMO_DEV_BASE } ),
				configFile: false,
				appType: 'custom',
				server: { middlewareMode: true, hmr: { server: server.httpServer ?? undefined } },
			} as InlineConfig );

			server.httpServer?.on( 'close', () => {

				editor?.then( ( e ) => e.close() );

			} );

			server.middlewares.use( async ( req, res, next ) => {

				const url = req.url ?? '';

				if ( ! url.startsWith( EDITOR_DEMO_DEV_BASE ) ) return next();

				try {

					const vite = await getEditor();
					const pathname = url.split( '?' )[ 0 ];

					if ( pathname === EDITOR_DEMO_DEV_BASE ) {

						const html = await fs.readFile( path.join( vite.config.root, 'static.html' ), 'utf-8' );

						res.setHeader( 'Content-Type', 'text/html' );
						res.end( await vite.transformIndexHtml( url, html ) );
						return;

					}

					vite.middlewares( req, res, next );

				} catch ( e ) {

					next( e );

				}

			} );

		},
	};

};
