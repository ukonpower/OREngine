<script setup lang="ts">
import { useData, withBase } from 'vitepress';

import compute from '@scene-shots/compute-webgl.png';
import lightMulti from '@scene-shots/light-multi-webgl.png';
import mainScene from '@scene-shots/main-webgl.png';
import materialPbr from '@scene-shots/material-pbr-webgl.png';
import postSsao from '@scene-shots/post-ssao-webgl.png';
import postSsr from '@scene-shots/post-ssr-webgl.png';
import rendererLite from '@scene-shots/renderer-lite-webgl.png';

import { editorSceneUrl } from './editorScene';
import GitHubIcon from './GitHubIcon.vue';

import type { OREngineThemeConfig } from '../config';

const { theme } = useData<OREngineThemeConfig>();

const features = [
	{
		title: 'HTML ファイル1つへの出力',
		text: 'エディタで作ったシーンを、自己解凍する HTML ファイル1つに出力します。出力にはシーンで使っているコンポーネントだけが含まれ、エディタのコードは含まれません。',
	},
	{
		title: 'コードで書くコンポーネントとシェーダー',
		text: 'コンポーネントは TypeScript で、シェーダーは GLSL / WGSL で書きます。決まったディレクトリにファイルを置くと、エディタの一覧に追加されます。',
	},
	{
		title: 'WebGL と WebGPU',
		text: 'レンダラーは WebGL と WebGPU から選べます。WebGL には、G バッファとポストプロセスを使わない軽量レンダラーもあります。',
	},
	{
		title: 'シェーダーで作る音',
		text: '楽器を GLSL で書き、ピアノロールで曲を作れます。曲は player ビルドでも再生されます。音は WebGL でだけ使えます。',
	},
];

// tests/scene-shots の、描画の機能ごとのシーン（WebGL）。押すとそのシーンをエディタのデモで開く
const examples = [
	{ src: materialPbr, scene: 'material-pbr', caption: 'PBR マテリアル' },
	{ src: lightMulti, scene: 'light-multi', caption: '複数のスポットライトと影' },
	{ src: postSsr, scene: 'post-ssr', caption: 'スクリーンスペース反射（SSR）' },
	{ src: postSsao, scene: 'post-ssao', caption: 'スクリーンスペースのアンビエントオクルージョン（SSAO）' },
	{ src: compute, scene: 'compute', caption: 'GPU で計算したパーティクル（Compute）' },
	{ src: rendererLite, scene: 'renderer-lite', caption: '軽量レンダラー' },
];
</script>

<template>
	<div class="or-home">

		<section class="or-home__hero">
			<div class="or-home__hero-text">
				<h1 class="or-home__title">OREngine</h1>
				<p class="or-home__lead">64KB intro を作るための、WebGL / WebGPU の 3D エンジンとエディタです。</p>
				<p class="or-home__desc">ブラウザで動くエディタでシーンを作り、コンポーネントを TypeScript で、シェーダーを GLSL / WGSL で書きます。作ったシーンは、自己解凍する HTML ファイル1つに出力できます。</p>
				<div class="or-home__actions">
					<a class="or-button or-button--primary" :href="theme.editorDemoUrl" target="_blank" rel="noreferrer">エディタのデモを開く ↗</a>
					<a class="or-button" :href="withBase( '/getting-started/installation' )">インストール手順を見る</a>
				</div>
				<div class="or-home__links">
					<a class="or-home__link" :href="theme.githubUrl" target="_blank" rel="noreferrer">
						<GitHubIcon />
						<span>GitHub でソースを見る</span>
					</a>
					<a class="or-home__link" :href="`${theme.releasesUrl}/tag/v${theme.version}`" target="_blank" rel="noreferrer">
						<svg class="or-icon" viewBox="0 0 16 16" aria-hidden="true">
							<path fill="currentColor" d="M1 7.775V2.75C1 1.784 1.784 1 2.75 1h5.025c.464 0 .91.184 1.238.513l6.25 6.25a1.75 1.75 0 0 1 0 2.474l-5.026 5.026a1.75 1.75 0 0 1-2.474 0l-6.25-6.25A1.752 1.752 0 0 1 1 7.775Zm1.5 0c0 .066.026.13.073.177l6.25 6.25a.25.25 0 0 0 .354 0l5.025-5.025a.25.25 0 0 0 0-.354l-6.25-6.25a.25.25 0 0 0-.177-.073H2.75a.25.25 0 0 0-.25.25ZM6 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" />
						</svg>
						<span><span class="or-home__version">v{{ theme.version }}</span> のリリースノートを見る</span>
					</a>
				</div>
			</div>
			<figure class="or-home__figure">
				<img :src="mainScene" alt="OREngine で描画したシーン">
			</figure>
		</section>

		<section class="or-home__section">
			<h2 class="or-home__heading">特徴</h2>
			<div class="or-home__features">
				<div v-for="feature in features" :key="feature.title">
					<h3>{{ feature.title }}</h3>
					<p>{{ feature.text }}</p>
				</div>
			</div>
		</section>

		<section class="or-home__section">
			<h2 class="or-home__heading">描画の例</h2>
			<div class="or-home__examples">
				<a v-for="example in examples" :key="example.caption" class="or-home__example" :href="editorSceneUrl( theme.editorDemoUrl, example.scene )" target="_blank" rel="noreferrer">
					<img :src="example.src" :alt="example.caption">
					<span class="or-home__example-caption">{{ example.caption }}</span>
					<span class="or-home__example-open">エディタのデモで開く ↗</span>
				</a>
			</div>
			<p class="or-home__more"><a :href="withBase( '/samples/' )">サンプルの一覧を見る</a></p>
		</section>

	</div>

	<footer class="or-footer">
		<div class="or-footer__inner">
			<span class="or-footer__name">OREngine</span>
			<a :href="withBase( '/getting-started/what-is-orengine' )">はじめに</a>
			<a :href="theme.releasesUrl" target="_blank" rel="noreferrer">リリースノート（GitHub）↗</a>
			<span class="or-footer__spacer"></span>
			<span class="or-footer__license">MIT License</span>
		</div>
	</footer>
</template>
