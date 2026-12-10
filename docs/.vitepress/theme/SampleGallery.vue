<script setup lang="ts">
import { useData, withBase } from 'vitepress';

import { editorSceneUrl, sceneShot } from './editorScene';

import type { OREngineThemeConfig } from '../config';

const { theme } = useData<OREngineThemeConfig>();

type Sample = {
	// シーン名（scenes/<scene>.json）
	scene: string;
	title: string;
	// 何を見せるシーンかの1文
	description: string;
	// そのシーンで使っている機能のページ。2つまで
	related: { text: string; link: string }[];
};

const guide = ( text: string, page: string ) => ( { text, link: `/guide/${page}` } );
const component = ( name: string, page: string ) => ( { text: name, link: `/reference/components/${page}` } );

// エディタのデモに入っているシーンを、カテゴリごとに並べる。見出しは各ページから /samples/#<見出し> でリンクされる
const categories: { title: string; samples: Sample[] }[] = [
	{
		title: 'カメラ',
		samples: [
			{ scene: 'camera-orthographic', title: '平行投影のカメラ', description: '遠近の付かない平行投影で、箱と塔を映します。', related: [ component( 'Camera', 'camera' ) ] },
			{ scene: 'camera-controls', title: 'カメラを動かすコンポーネント', description: 'カメラを被写体のまわりで回し、手ぶれのように揺らします。', related: [ component( 'CameraOrbitAnim', 'camera-orbit-anim' ), component( 'CameraShake', 'camera-shake' ) ] },
		],
	},
	{
		title: 'ライト',
		samples: [
			{ scene: 'light-directional', title: 'ディレクショナルライト', description: '平行に差す光で、影を落とします。', related: [ component( 'Light', 'light' ), guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
			{ scene: 'light-spot', title: 'スポットライト', description: '円錐の範囲を照らす光で、影を落とします。', related: [ component( 'Light', 'light' ), guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
			{ scene: 'light-multi', title: '複数のスポットライト', description: '赤・緑・青の3つのスポットライトを重ねます。', related: [ component( 'Light', 'light' ) ] },
		],
	},
	{
		title: 'マテリアル',
		samples: [
			{ scene: 'material-pbr', title: 'PBR マテリアル', description: '粗さ・金属らしさ・発光の値を変えた球を並べます。', related: [ guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
			{ scene: 'material-environment', title: '環境マップ', description: '周りの景色を映り込ませた鏡面の球を並べます。', related: [ guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
			{ scene: 'material-transmission', title: '透過', description: '裏から当たった光を通す薄い板と、通さない板を並べます。', related: [ guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
			{ scene: 'material-forward', title: 'フォワード描画', description: 'deferred・forward・半透明・屈折で描いた物を並べます。', related: [ guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
			{ scene: 'material-unlit', title: 'ライティングしないマテリアル', description: '光を当てずに色をそのまま出すマテリアルで、モデルを描きます。', related: [ guide( 'マテリアルとライトを設定する', 'material-light' ) ] },
		],
	},
	{
		title: 'ポストエフェクト',
		samples: [
			{ scene: 'post-bloom', title: 'ブルーム', description: '明るい部分の光をにじませます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-dof', title: '被写界深度', description: 'ピントの合っていない部分をぼかします。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ), component( 'Camera', 'camera' ) ] },
			{ scene: 'post-lightShaft', title: 'ライトシャフト', description: '光源から差し込む光の筋を描きます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-motionBlur', title: 'モーションブラー', description: '動いている箱だけを、動く向きにぶらします。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-ssao', title: 'SSAO', description: '箱の隙間や接地面に、くぼみの暗がりを付けます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-ssr', title: 'SSR', description: '床に、周りの物を映り込ませます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-sss', title: 'SSS（表面下散乱）', description: '表面下散乱のある球と無い球を並べます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-toneMap', title: 'トーンマップ', description: 'aces のトーンマップで、明るさを画面の範囲に収めます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-toneMap-agx', title: 'トーンマップ（AgX）', description: 'agx のトーンマップで、明るさを画面の範囲に収めます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-toneMap-neutral', title: 'トーンマップ（Neutral）', description: 'neutral のトーンマップで、明るさを画面の範囲に収めます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ) ] },
			{ scene: 'post-user', title: '自作のポストエフェクト', description: 'カメラに付けたコンポーネントから、自分のシェーダーで画面を仕上げます。', related: [ guide( 'ポストエフェクトをかける', 'post-effect' ), component( 'PostProcessPipeline', 'post-process-pipeline' ) ] },
		],
	},
	{
		title: 'キーフレーム',
		samples: [
			{ scene: 'keyframe', title: 'キーフレームアニメーション', description: '補間の種類を変えたキーや、複数のフィールドで共有したカーブで物を動かします。', related: [ guide( 'キーフレームを打つ', 'keyframe' ), component( 'Animation', 'animation' ) ] },
		],
	},
	{
		title: '音楽',
		samples: [
			{ scene: 'music', title: '曲とシーン', description: 'シェーダーで作った曲を、シーンに合わせて鳴らします。', related: [ guide( '曲を作る', 'music' ), component( 'Music', 'music' ) ] },
			{ scene: 'music-spectrum', title: 'スペクトラム', description: '鳴っている音の周波数ごとの強さで、波の形を変えます。', related: [ guide( '曲を作る', 'music' ), component( 'Music', 'music' ) ] },
			{ scene: 'music-lastNote', title: '最後に鳴ったノート', description: 'トラックのノートが鳴るたびに、並べた板を光らせます。', related: [ guide( '曲を作る', 'music' ), component( 'Cloner', 'cloner' ) ] },
			{ scene: 'music-currentClip', title: '再生中のクリップ', description: '再生中のクリップに合わせて、並べた板の色を変えます。', related: [ guide( '曲を作る', 'music' ), component( 'Cloner', 'cloner' ) ] },
		],
	},
	{
		title: 'GPU の計算',
		samples: [
			{ scene: 'compute', title: 'GPU で計算したパーティクル', description: 'パーティクルの位置を毎フレーム GPU で計算して描きます。', related: [ component( 'GPUCompute', 'gpu-compute' ), guide( 'シェーダーを書く', 'shader' ) ] },
		],
	},
	{
		title: '軽量レンダラー',
		samples: [
			{ scene: 'renderer-lite', title: '軽量レンダラー', description: '軽量レンダラーで、PBR マテリアルの球を並べます。', related: [ guide( '軽量レンダラーを使う', 'lite-renderer' ) ] },
			{ scene: 'material-unlit-lite', title: '軽量レンダラーのライティングしないマテリアル', description: '軽量レンダラーで、光を当てずにモデルを描きます。', related: [ guide( '軽量レンダラーを使う', 'lite-renderer' ) ] },
		],
	},
	{
		title: '複製',
		samples: [
			{ scene: 'cloner', title: '格子に並べた複製', description: '1つの箱を格子状に複製し、全体を回します。', related: [ component( 'Cloner', 'cloner' ), component( 'ObjectRotate', 'object-rotate' ) ] },
		],
	},
	{
		title: 'コンポーネントの例',
		samples: [
			{ scene: 'component', title: '形を描くコンポーネント', description: '立方体の Mesh を作り、タイムラインに合わせて回します。', related: [ guide( 'コンポーネントを作成する', 'component' ) ] },
			{ scene: 'field', title: 'フィールドを持つコンポーネント', description: '回る速さや軸をフィールドで変え、フィールドの表示を差し替えます。', related: [ guide( 'フィールドを足す', 'field' ) ] },
			{ scene: 'shader', title: 'シェーダーで形と色を決める', description: '頂点シェーダーで球の表面を波打たせ、色を uniform で渡します。', related: [ guide( 'シェーダーを書く', 'shader' ) ] },
			{ scene: 'component-shapes', title: '線と点で描く形', description: 'インスタンシングで、点の格子と破線の箱を描きます。', related: [ guide( 'シェーダーを書く', 'shader' ) ] },
			{ scene: 'component-particles', title: 'パーティクル', description: 'GPU で計算した軌跡と、空中に漂う点を描きます。', related: [ component( 'GPUCompute', 'gpu-compute' ), guide( 'シェーダーを書く', 'shader' ) ] },
		],
	},
];
</script>

<template>
	<section v-for="category in categories" :key="category.title" class="or-samples">
		<h2 :id="category.title.replaceAll( ' ', '-' )">{{ category.title }}</h2>
		<div class="or-samples__grid">
			<div v-for="sample in category.samples" :key="sample.scene" class="or-samples__card">
				<a :href="editorSceneUrl( theme.editorDemoUrl, sample.scene )" target="_blank" rel="noreferrer">
					<img :src="sceneShot( sample.scene )" :alt="sample.title">
				</a>
				<span class="or-samples__title">{{ sample.title }}</span>
				<span class="or-samples__description">{{ sample.description }}</span>
				<span class="or-samples__related">
					<template v-for="( page, index ) in sample.related" :key="page.link">
						<template v-if="index > 0">・</template>
						<a :href="withBase( page.link )">{{ page.text }}</a>
					</template>
				</span>
				<a class="or-samples__open" :href="editorSceneUrl( theme.editorDemoUrl, sample.scene )" target="_blank" rel="noreferrer">エディタのデモで開く ↗</a>
			</div>
		</div>
	</section>
</template>
