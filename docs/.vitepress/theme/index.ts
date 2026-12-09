import DefaultTheme from 'vitepress/theme-without-fonts';

import Layout from './Layout.vue';
import ProductionFlow from './ProductionFlow.vue';

import type { Theme } from 'vitepress';

import './style.scss';

// 既定のテーマに、ヘッダーのバージョン表示・パンくず・図の部品を足す。フォントはエディタと同じものを使うので Inter は読まない
const theme: Theme = {
	extends: DefaultTheme,
	Layout,
	enhanceApp( { app } ) {

		app.component( 'ProductionFlow', ProductionFlow );

	},
};

export default theme;
