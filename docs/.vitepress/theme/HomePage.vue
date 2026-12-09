<script setup lang="ts">
import { useData, withBase } from 'vitepress';

import compute from '@scene-shots/compute-webgl.png';
import lightMulti from '@scene-shots/light-multi-webgl.png';
import mainScene from '@scene-shots/main-webgl.png';
import materialPbr from '@scene-shots/material-pbr-webgl.png';
import postSsao from '@scene-shots/post-ssao-webgl.png';
import postSsr from '@scene-shots/post-ssr-webgl.png';
import rendererLite from '@scene-shots/renderer-lite-webgl.png';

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

// tests/scene-shots の、描画の機能ごとのシーン（WebGL）
const examples = [
	{ src: materialPbr, caption: 'PBR マテリアル' },
	{ src: lightMulti, caption: '複数のスポットライトと影' },
	{ src: postSsr, caption: 'スクリーンスペース反射（SSR）' },
	{ src: postSsao, caption: 'スクリーンスペースのアンビエントオクルージョン（SSAO）' },
	{ src: compute, caption: 'GPU で計算したパーティクル（Compute）' },
	{ src: rendererLite, caption: '軽量レンダラー' },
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
					<a class="or-button or-button--primary" :href="withBase( '/getting-started/installation' )">インストール手順を見る</a>
					<a class="or-button" :href="theme.editorDemoUrl" target="_blank" rel="noreferrer">エディタのデモを開く ↗</a>
				</div>
				<ul class="or-home__links">
					<li>最新バージョン: <span class="or-home__version">v{{ theme.version }}</span>（<a :href="`${theme.releasesUrl}/tag/v${theme.version}`" target="_blank" rel="noreferrer">リリースノートを見る ↗</a>）</li>
					<li><a :href="theme.githubUrl" target="_blank" rel="noreferrer">GitHub でソースを見る ↗</a></li>
				</ul>
			</div>
			<figure class="or-home__figure">
				<img :src="mainScene" alt="demo-webgl の main シーン">
				<figcaption>demo-webgl の main シーン</figcaption>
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
				<figure v-for="example in examples" :key="example.caption">
					<img :src="example.src" :alt="example.caption">
					<figcaption>{{ example.caption }}</figcaption>
				</figure>
			</div>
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
