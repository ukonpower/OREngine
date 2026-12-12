import { Popover } from '../../src/features/Popover';
import { PopoverProvider } from '../../src/features/Popover/providers/PopoverProvider';

import type { Decorator } from '@storybook/react-vite';

// usePopover を通るストーリー用。開閉状態しか要らないため、この階層だけを与える
export const withPopover: Decorator = ( Story ) => (
	<PopoverProvider>
		<Story />
		<Popover />
	</PopoverProvider>
);
