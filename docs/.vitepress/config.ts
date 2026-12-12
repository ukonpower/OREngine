import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfigWithTheme, type DefaultTheme } from 'vitepress';

import pkg from '../../package.json';

import { EDITOR_DEMO_DEV_BASE, editorDemoDev } from './editorDemo';

const repoRoot = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '../..' );

const GITHUB_URL = 'https://github.com/ukonpower/OREngine';

// GitHub Pages では /OREngine/docs/ に置く（.github/workflows/deploy-pages.yml が BASE_PATH で渡す）
const base = process.env.BASE_PATH ?? '/';

// vitepress dev docs で起動されたか
const isDev = process.argv[ 2 ] === 'dev';

// エディタのデモの URL。デプロイではドキュメントの1つ上の階層に、同じコミットのエディタのデモが置かれる。
// docs:dev では、このサーバーが作業中のコードから配信する（editorDemo.ts）
const editorDemoUrl = isDev ? EDITOR_DEMO_DEV_BASE : new URL( '../', `https://example.com${base}` ).pathname;

export interface OREngineThemeConfig extends DefaultTheme.Config {
	// main へのマージはリリースのときだけなので、デプロイされたサイトではこれが最新のリリースの番号になる
	version: string;
	githubUrl: string;
	releasesUrl: string;
	editorDemoUrl: string;
}

// コードの色。白黒だけにし、明るさで役割を分ける（キーワードと記号は暗く、関数と型はいちばん明るく）。
// 値は uipower のトークン（packages/uipower/src/styles/_tokens.scss）を CSS 変数のまま参照し、サイトに書き写さない
const codeTheme = {
	name: 'orengine',
	type: 'dark' as const,
	colors: {
		'editor.foreground': 'var(--or-fg-default)',
		'editor.background': 'var(--or-surface-panel)',
	},
	tokenColors: [
		{
			scope: [ 'punctuation', 'meta.brace', 'keyword.operator' ],
			settings: { foreground: 'var(--or-fg-subtle)' },
		},
		{
			// GLSL の型（float・void）は、関数の外では storage.type.glsl、中では C の文法の storage.type.built-in.primitive.c になる
			scope: [ 'keyword', 'storage', 'storage.type', 'storage.modifier', 'variable.language', 'constant.language', 'keyword.operator.new', 'keyword.operator.expression', 'keyword.control.directive', 'punctuation.definition.directive', 'meta.preprocessor', 'storage.type.glsl', 'storage.type.built-in.primitive.c' ],
			settings: { foreground: 'var(--or-fg-subtle)' },
		},
		{
			scope: [ 'string', 'punctuation.definition.string', 'constant.numeric', 'constant.other' ],
			settings: { foreground: 'var(--or-fg-strong)' },
		},
		{
			scope: [ 'entity.name.function', 'support.function', 'variable.function', 'meta.function-call entity.name.function', 'entity.name.type', 'entity.name.class', 'entity.other.inherited-class', 'support.type', 'support.class' ],
			settings: { foreground: 'var(--or-docs-accent)' },
		},
		{
			scope: [ 'variable.parameter', 'variable.other', 'meta.object-literal.key', 'variable.other.property' ],
			settings: { foreground: 'var(--or-fg-default)' },
		},
		{
			scope: [ 'comment', 'punctuation.definition.comment' ],
			settings: { foreground: 'color-mix(in srgb, var(--or-fg-subtle) 70%, var(--or-surface-panel))', fontStyle: 'italic' },
		},
	],
};

export default defineConfigWithTheme<OREngineThemeConfig>( {
	lang: 'ja',
	title: 'OREngine',
	description: '64KB intro を作るための、WebGL / WebGPU の 3D エンジンとエディタです。',
	base,
	srcExclude: [ 'CLAUDE.md' ],
	// エディタと同じくダークだけにする
	appearance: 'force-dark',
	markdown: {
		theme: codeTheme,
		container: {
			tipLabel: 'ヒント',
			warningLabel: '注意',
			dangerLabel: '警告',
			infoLabel: '情報',
			detailsLabel: '詳細',
		},
	},
	vite: {
		plugins: [ editorDemoDev( path.join( repoRoot, 'demo-webgl' ) ) ],
		css: {
			preprocessorOptions: {
				scss: { api: 'modern-compiler' },
			},
		},
		resolve: {
			alias: {
				// 例の画像は tests/scene-shots の PNG をそのまま使う
				'@scene-shots': path.join( repoRoot, 'tests/scene-shots' ),
				// トークン（style.scss）を uipower のパッケージ名で読む
				uipower: path.join( repoRoot, 'packages/uipower/src' ),
			},
		},
	},
	themeConfig: {
		version: pkg.version,
		githubUrl: GITHUB_URL,
		releasesUrl: `${GITHUB_URL}/releases`,
		editorDemoUrl,
		nav: [
			{ text: 'はじめに', link: '/getting-started/what-is-orengine', activeMatch: '/getting-started/' },
			{ text: 'ガイド', link: '/guide/', activeMatch: '/guide/' },
			{ text: 'リファレンス', link: '/reference/', activeMatch: '/reference/' },
			{ text: 'サンプル', link: '/samples/', activeMatch: '/samples/' },
			{ text: 'リリース ↗', link: `${GITHUB_URL}/releases` },
		],
		// サンプルはサイドバーを持たない（1ページで、カテゴリはページ内の目次で移る）
		sidebar: {
			'/getting-started/': [
				{
					text: 'はじめに',
					items: [
						{ text: 'OREngine とは', link: '/getting-started/what-is-orengine' },
						{ text: 'エディタを触る', link: '/getting-started/try-editor' },
						{ text: 'インストール', link: '/getting-started/installation' },
						{ text: 'クイックスタート', link: '/getting-started/quickstart' },
						{ text: 'アップデート', link: '/getting-started/update' },
					],
				},
			],
			'/guide/': [
				{
					text: 'ガイド',
					items: [
						{ text: 'ガイドの一覧', link: '/guide/' },
					],
				},
				{
					text: 'エディタ',
					items: [
						{ text: 'エディタの画面を使う', link: '/guide/editor' },
						{ text: 'エンティティを組む', link: '/guide/entity' },
						{ text: 'キーフレームを打つ', link: '/guide/keyframe' },
						{ text: 'Blender からシーンを送る', link: '/guide/blidge' },
					],
				},
				{
					text: 'コード',
					items: [
						{ text: 'コンポーネントを作成する', link: '/guide/component' },
						{ text: 'フィールドを足す', link: '/guide/field' },
						{ text: 'シェーダーを書く', link: '/guide/shader' },
						{ text: '曲を作る', link: '/guide/music' },
					],
				},
				{
					text: '描画',
					items: [
						{ text: 'マテリアルとライトを設定する', link: '/guide/material-light' },
						{ text: 'ポストエフェクトをかける', link: '/guide/post-effect' },
						{ text: '軽量レンダラーを使う', link: '/guide/lite-renderer' },
					],
				},
				{
					text: '出力',
					items: [
						{ text: 'player ビルドを作る', link: '/guide/player-build' },
						{ text: 'サイズを減らす', link: '/guide/reduce-size' },
						{ text: 'シーン CLI で編集する', link: '/guide/scene-cli' },
					],
				},
			],
			// コンポーネントは、エディタの Add Component のメニューと同じ区分で並べる
			'/reference/': [
				{
					text: 'リファレンス',
					items: [
						{ text: 'コンポーネントの一覧', link: '/reference/' },
						{ text: 'ランタイム API の一覧', link: '/reference/api/' },
						{ text: 'Library の一覧', link: '/reference/library/' },
					],
				},
				{
					text: 'Built-in',
					items: [
						{ text: 'Camera', link: '/reference/components/camera' },
						{ text: 'Light', link: '/reference/components/light' },
						{ text: 'Mesh', link: '/reference/components/mesh' },
					],
				},
				{
					text: 'Camera',
					items: [
						{ text: 'CameraOrbitAnim', link: '/reference/components/camera-orbit-anim' },
						{ text: 'CameraShake', link: '/reference/components/camera-shake' },
						{ text: 'LookAt', link: '/reference/components/look-at' },
						{ text: 'OrbitControls', link: '/reference/components/orbit-controls' },
					],
				},
				{
					text: 'Object',
					items: [
						{ text: 'ObjectRotate', link: '/reference/components/object-rotate' },
					],
				},
				{
					text: 'Utility',
					items: [
						{ text: 'Animation', link: '/reference/components/animation' },
						{ text: 'BLidgeClient', link: '/reference/components/blidge-client' },
						{ text: 'Cloner', link: '/reference/components/cloner' },
						{ text: 'Music', link: '/reference/components/music' },
					],
				},
				{
					text: 'コードから使うクラス',
					items: [
						{ text: 'BLidger', link: '/reference/components/blidger' },
						{ text: 'GPUCompute', link: '/reference/components/gpu-compute' },
						{ text: 'GPUComputePass', link: '/reference/components/gpu-compute-pass' },
						{ text: 'MaterialOverride', link: '/reference/components/material-override' },
						{ text: 'PostProcessPipeline', link: '/reference/components/post-process-pipeline' },
					],
				},
				{
					text: 'ランタイム API',
					items: [
						{ text: 'Engine', link: '/reference/api/engine' },
						{ text: 'Entity', link: '/reference/api/entity' },
						{ text: 'Component', link: '/reference/api/component' },
						{ text: 'Geometry', link: '/reference/api/geometry' },
						{ text: 'Material', link: '/reference/api/material' },
						{ text: 'Resources', link: '/reference/api/resources' },
					],
				},
				{
					text: 'Library',
					items: [
						{ text: 'Cloner の並べ方', link: '/reference/library/cloner-layouts' },
						{ text: '楽器', link: '/reference/library/instruments' },
					],
				},
			],
		},
		outline: {
			level: [ 2, 3 ],
			label: 'このページ',
		},
		docFooter: {
			prev: '前へ',
			next: '次へ',
		},
		sidebarMenuLabel: 'メニュー',
		returnToTopLabel: 'ページの先頭へ',
		notFound: {
			title: 'ページが見つかりません',
			quote: 'URL を確かめるか、トップページから探してください。',
			linkText: 'トップページを開く',
		},
	},
} );
