import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const storybookDir = path.dirname( fileURLToPath( import.meta.url ) );

// Storybook 用の vite 設定。tsconfig の paths と同じエイリアスをここでも張る
export default defineConfig( {
	resolve: {
		alias: [
			{ find: /^@storybook-support\/(.*)$/, replacement: path.join( storybookDir, '$1' ) },
		],
	},
	// react-vite フレームワークは react プラグインを注入しないので自前で入れる
	plugins: [ react() ],
} );
