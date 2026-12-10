import path from 'path';

import { projectConfigPath, readProjectConfig } from '../../../ProjectConfig';

import type { RendererName } from '../../configs';
import type { Plugin } from 'vite';

// dev サーバーの起動中に orengine.json の backend が書き換わったら、ターミナルに再起動を促す。
// @or-renderer の alias は起動時にコードから作った設定で固定していて、vite の restart では作り直されないため、自動では立て直さない
export const ProjectConfigWatch = ( projectDir: string, renderer: RendererName ): Plugin => ( {
	name: 'orengine-project-config-watch',
	configureServer( server ) {

		const file = path.resolve( projectConfigPath( projectDir ) );

		// プロジェクトは vite の root 外にあるので、監視に足さないと変更を拾えない
		server.watcher.add( file );

		const onChange = ( changed: string ) => {

			if ( path.resolve( changed ) !== file ) return;

			const logger = server.config.logger;

			try {

				const backend = readProjectConfig( projectDir ).backend;

				if ( backend === renderer ) return;

				logger.warn( `[orengine] orengine.json の backend が ${renderer} から ${backend} に変わりました。反映するには dev サーバーを立て直してください`, { timestamp: true } );

			} catch ( e ) {

				logger.error( `[orengine] ${( e as Error ).message}`, { timestamp: true } );

			}

		};

		server.watcher.on( 'change', onChange );
		server.watcher.on( 'add', onChange );
		server.watcher.on( 'unlink', onChange );

	},
} );
