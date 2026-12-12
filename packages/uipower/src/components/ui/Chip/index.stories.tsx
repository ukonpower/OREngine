import { Chip } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Chip',
	component: Chip,
	decorators: [ ( Story ) => <div style={{ display: 'flex', gap: '4px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof Chip>;

export default meta;

type Story = StoryObj<typeof meta>;

const noop = () => {};

export const Default: Story = {
	args: { children: 'main', onClick: noop },
};

// onClick を省くと押せない札になる
export const Static: Story = {
	args: { children: 'main' },
};

export const Tones: Story = {
	render: () => <>
		<Chip onClick={noop}>neutral</Chip>
		<Chip tone="danger" onClick={noop}>danger</Chip>
		<Chip tone="waiting" onClick={noop}>waiting</Chip>
		<Chip tone="running" onClick={noop}>running</Chip>
		<Chip tone="new" onClick={noop}>new</Chip>
	</>,
};

export const Outline: Story = {
	render: () => <>
		<Chip variant="outline" onClick={noop}>neutral</Chip>
		<Chip variant="outline" tone="waiting" onClick={noop}>waiting</Chip>
		<Chip variant="outline" tone="new" onClick={noop}>new</Chip>
	</>,
};

// 今選んでいる札は枠で強調する
export const Active: Story = {
	render: () => <>
		<Chip active onClick={noop}>main</Chip>
		<Chip onClick={noop}>draft</Chip>
		<Chip variant="outline" active onClick={noop}>outline</Chip>
	</>,
};

// 今は無い項目は取り消し線で見せる
export const Struck: Story = {
	args: { children: 'draft', variant: 'outline', struck: true, onClick: noop },
};

// onRemove を渡すと右端に × を出す
export const Removable: Story = {
	args: { children: 'main', onRemove: noop, removeTitle: 'Remove' },
};

// pressed を渡すとオン・オフの札になる。オフは溝の色に沈む
export const Pressed: Story = {
	render: () => <>
		<Chip pressed={true} onClick={noop}>SSAO</Chip>
		<Chip pressed={false} onClick={noop}>Light shaft</Chip>
	</>,
};
