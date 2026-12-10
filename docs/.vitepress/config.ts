import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfigWithTheme, type DefaultTheme } from 'vitepress';

import pkg from '../../package.json';

const repoRoot = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '../..' );

const GITHUB_URL = 'https://github.com/ukonpower/OREngine';

export interface OREngineThemeConfig extends DefaultTheme.Config {
	// main へのマージはリリースのときだけなので、デプロイされたサイトではこれが最新のリリースの番号になる
	version: string;
	githubUrl: string;
	releasesUrl: string;
	editorDemoUrl: string;
}

// コードの色。値は uipower のトークン（packages/uipower/styles/_tokens.scss）を CSS 変数のまま参照し、サイトに書き写さない
const codeTheme = {
	name: 'orengine',
	type: 'dark' as const,
	colors: {
		'editor.foreground': 'var(--or-text-muted)',
		'editor.background': 'var(--or-bg-panel)',
	},
	tokenColors: [
		{
			scope: [ 'comment', 'punctuation.definition.comment' ],
			settings: { foreground: 'var(--or-text-dim)' },
		},
		{
			scope: [ 'keyword', 'storage', 'storage.type', 'storage.modifier', 'variable.language', 'constant.language', 'entity.name.tag' ],
			settings: { foreground: 'var(--or-text)' },
		},
		{
			scope: [ 'string', 'constant.numeric' ],
			settings: { foreground: 'var(--or-text)' },
		},
	],
};

export default defineConfigWithTheme<OREngineThemeConfig>( {
	lang: 'ja',
	title: 'OREngine',
	description: '64KB intro を作るための、WebGL / WebGPU の 3D エンジンとエディタです。',
	// GitHub Pages では /OREngine/docs/ に置く（.github/workflows/deploy-pages.yml が BASE_PATH で渡す）
	base: process.env.BASE_PATH ?? '/',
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
		css: {
			preprocessorOptions: {
				scss: { api: 'modern-compiler' },
			},
		},
		resolve: {
			alias: {
				// 例の画像は tests/scene-shots の PNG をそのまま使う
				'@scene-shots': path.join( repoRoot, 'tests/scene-shots' ),
				// トークン（style.scss）とフォント（theme/index.ts）を uipower のパッケージ名で読む
				uipower: path.join( repoRoot, 'packages/uipower' ),
			},
		},
	},
	themeConfig: {
		version: pkg.version,
		githubUrl: GITHUB_URL,
		releasesUrl: `${GITHUB_URL}/releases`,
		editorDemoUrl: 'https://ukonpower.github.io/OREngine/',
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
						{ text: 'キーフレームを打つ', link: '/guide/keyframe' },
					],
				},
			],
			'/reference/': [
				{
					text: 'リファレンス',
					items: [
						{ text: 'リファレンスの一覧', link: '/reference/' },
					],
				},
				{
					text: 'コンポーネント',
					items: [
						{ text: 'LookAt', link: '/reference/components/look-at' },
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
