import { Skeleton } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Skeleton',
	component: Skeleton,
	decorators: [ ( Story ) => <div style={{ width: '360px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story = StoryObj<typeof meta>;

// 幅を省くと親の幅いっぱいになる
export const Default: Story = {
	args: { height: 22 },
};

export const AspectRatio: Story = {
	args: { width: 120, aspectRatio: 1 },
};

// あとから出る中身と同じ形に並べて使う
const Card = () => {

	return <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
		<Skeleton aspectRatio={1} />
		<Skeleton width="50%" height={10} />
	</div>;

};

export const Cards: Story = {
	render: () => <div style={{ display: 'grid', gridTemplateColumns: 'repeat( 4, minmax( 0, 1fr ) )', gap: '8px' }}>
		<Card />
		<Card />
		<Card />
		<Card />
	</div>,
};
