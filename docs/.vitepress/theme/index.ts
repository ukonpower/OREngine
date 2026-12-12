import DefaultTheme from 'vitepress/theme-without-fonts';

import Layout from './Layout.vue';
import OpenInEditor from './OpenInEditor.vue';
import ProductionFlow from './ProductionFlow.vue';
import SampleGallery from './SampleGallery.vue';

import type { Theme } from 'vitepress';

import '../../../packages/orengine/editor/styles/fonts.css';
import './style.scss';

// 既定のテーマに、ヘッダーのバージョン表示・パンくず・図の部品・エディタのデモで開くリンクを足す。フォントは uipower のトークンで読むもの（エディタと同じ Inter など）を使うので、VitePress 同梱の Inter は読まない
const theme: Theme = {
	extends: DefaultTheme,
	Layout,
	enhanceApp( { app } ) {

		app.component( 'ProductionFlow', ProductionFlow );
		app.component( 'OpenInEditor', OpenInEditor );
		app.component( 'SampleGallery', SampleGallery );

	},
};

export default theme;
