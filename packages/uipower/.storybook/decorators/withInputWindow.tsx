import { InputWindowProvider } from '../../src/features/InputWindow/providers/InputWindowProvider';

import type { Decorator } from '@storybook/react-vite';

// InputNumber / InputText は useInputWindow を通るので Provider 無しでは例外になる。
// 入力ウィンドウの開閉状態しか要らないため、この階層だけを与える
export const withInputWindow: Decorator = ( Story ) => (
	<InputWindowProvider>
		<Story />
	</InputWindowProvider>
);
