import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
	stories: [ '../src/**/*.stories.@(ts|tsx)' ],
	addons: [],

	framework: {
		name: '@storybook/react-vite',
		// ルートの vite.config.ts はライブラリビルド用（build.lib）なので、Storybook には別の設定を読ませる
		options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } },
	},
};

export default config;
