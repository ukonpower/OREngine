import 'orengine/editor/styles/fonts.css';
import 'uipower/styles/style.scss';
import 'orengine/editor/styles/tokens.scss';

import type { Preview } from '@storybook/react-vite';

const preview: Preview = {
	parameters: {
		// エディタのパネルは親いっぱいに広がる前提なので余白を挟まない
		layout: 'fullscreen',
	},
};

export default preview;
