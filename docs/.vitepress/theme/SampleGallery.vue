<script setup lang="ts">
import { useData } from 'vitepress';

import { editorSceneUrl, sceneShot } from './editorScene';

import type { OREngineThemeConfig } from '../config';

const { theme } = useData<OREngineThemeConfig>();

// エディタのデモに入っているシーンを、カテゴリごとに並べる。scene はシーン名（scenes/<scene>.json）
const categories = [
	{
		title: 'カメラ',
		samples: [
			{ scene: 'camera-orthographic', title: '平行投影のカメラ' },
		],
	},
	{
		title: 'ライト',
		samples: [
			{ scene: 'light-directional', title: 'ディレクショナルライト' },
			{ scene: 'light-spot', title: 'スポットライト' },
			{ scene: 'light-multi', title: '複数のスポットライト' },
		],
	},
	{
		title: 'マテリアル',
		samples: [
			{ scene: 'material-pbr', title: 'PBR マテリアル' },
			{ scene: 'material-environment', title: '環境マップ' },
			{ scene: 'material-transmission', title: '透過' },
			{ scene: 'material-forward', title: 'フォワード描画' },
			{ scene: 'material-unlit', title: 'ライティングしないマテリアル' },
		],
	},
	{
		title: 'ポストエフェクト',
		samples: [
			{ scene: 'post-bloom', title: 'ブルーム' },
			{ scene: 'post-dof', title: '被写界深度' },
			{ scene: 'post-lightShaft', title: 'ライトシャフト' },
			{ scene: 'post-motionBlur', title: 'モーションブラー' },
			{ scene: 'post-ssao', title: 'SSAO' },
			{ scene: 'post-ssr', title: 'SSR' },
			{ scene: 'post-sss', title: 'SSS（表面下散乱）' },
			{ scene: 'post-toneMap', title: 'トーンマップ' },
			{ scene: 'post-toneMap-agx', title: 'トーンマップ（AgX）' },
			{ scene: 'post-toneMap-neutral', title: 'トーンマップ（Neutral）' },
			{ scene: 'post-user', title: '自作のポストエフェクト' },
		],
	},
	{
		title: 'キーフレーム',
		samples: [
			{ scene: 'keyframe', title: 'キーフレームアニメーション' },
		],
	},
	{
		title: '音楽',
		samples: [
			{ scene: 'music', title: '曲とシーン' },
			{ scene: 'music-spectrum', title: 'スペクトラム' },
			{ scene: 'music-lastNote', title: '最後に鳴ったノート' },
			{ scene: 'music-currentClip', title: '再生中のクリップ' },
		],
	},
	{
		title: 'GPU の計算',
		samples: [
			{ scene: 'compute', title: 'GPU で計算したパーティクル' },
		],
	},
	{
		title: '軽量レンダラー',
		samples: [
			{ scene: 'renderer-lite', title: '軽量レンダラー' },
			{ scene: 'material-unlit-lite', title: '軽量レンダラーのライティングしないマテリアル' },
		],
	},
];
</script>

<template>
	<section v-for="category in categories" :key="category.title" class="or-samples">
		<h2 :id="category.title">{{ category.title }}</h2>
		<div class="or-samples__grid">
			<a
				v-for="sample in category.samples"
				:key="sample.scene"
				class="or-samples__card"
				:href="editorSceneUrl( theme.editorDemoUrl, sample.scene )"
				target="_blank"
				rel="noreferrer"
			>
				<img :src="sceneShot( sample.scene )" :alt="sample.title">
				<span class="or-samples__title">{{ sample.title }}</span>
				<span class="or-samples__open">エディタのデモで開く ↗</span>
			</a>
		</div>
	</section>
</template>
