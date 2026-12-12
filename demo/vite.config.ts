import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const demoDir = path.dirname( fileURLToPath( import.meta.url ) );

// GitHub Pages に置くデモページのビルド設定。ルートの vite.config.ts はライブラリビルド用なので分けている
export default defineConfig( {
	root: demoDir,
	// Pages は https://<user>.github.io/uipower/ のようにサブパスで配信されるため、アセットを相対パスで参照させる
	base: './',
	plugins: [ react() ],
	// iPhone などの別端末から LAN / Tailscale 越しに開くため、全インターフェースで待ち受ける。
	// Tailscale のマシン名（ドメイン無しの短い名前を含む）でも開けるよう Host ヘッダーの制限も外す。
	// 開発サーバーは秘密を持たないデモを配るだけなので、DNS リバインディング対策を外す影響は小さい
	server: {
		host: true,
		allowedHosts: true,
	},
	build: {
		// Storybook は site/storybook に出すので、同じ site/ にまとめて Pages へ上げる
		outDir: path.join( demoDir, '../site' ),
		emptyOutDir: true,
	},
} );
