import { defineConfig } from 'vite';

// uipower をライブラリとしてビルドする設定。利用側は今は src を直接読むので、
// このビルドは「エイリアスや sass の loadPaths 無しで通るか」の検証を兼ねている
export default defineConfig( {
	build: {
		outDir: 'dist',
		emptyOutDir: true,
		lib: {
			entry: 'src/index.ts',
			formats: [ 'es' ],
			fileName: 'uipower',
			cssFileName: 'uipower',
		},
		rollupOptions: {
			// peerDependencies と同じもの。利用側の React を使わせるため同梱しない
			external: [ 'react', 'react-dom', 'react/jsx-runtime' ],
		},
	},
} );
