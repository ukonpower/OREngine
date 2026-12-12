import { ArrowIcon } from '../ArrowIcon';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { PlayIcon } from '../PlayIcon';

import { ScreenHeader } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/ScreenHeader',
	component: ScreenHeader,
	// 帯は親の幅いっぱいに広がるので、置いたときの幅を与える
	decorators: [ ( Story ) => <div style={{ width: '640px' }}><Story /></div> ],
} satisfies Meta<typeof ScreenHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

const onClick = () => { /* storybook では移動しない */ };

const logo = <span style={{ fontSize: 'var(--or-font-md)', fontWeight: 'bold' }}>uipower</span>;

const breadcrumbs = [
	{ label: 'Projects', onClick },
	{ label: 'demo-webgl', onClick },
	{ label: 'Scenes', onClick },
	{ label: 'intro', onClick },
	{ label: 'OREngineCube' },
];

export const Basic: Story = {
	args: { logo, breadcrumbs },
};

// 幅が足りないときは先頭と末尾を残し、間の階層を「…」にまとめる。「…」を押すと省いた階層をメニューで出す
export const Collapsed: Story = {
	decorators: [ ( Story ) => <div style={{ width: '280px' }}><Story /></div> ],
	args: { logo, breadcrumbs },
};

// ロゴの右の欄に、1つ上の画面へ戻るボタンを置く
export const WithStart: Story = {
	args: {
		logo,
		breadcrumbs,
		start: <Button square title="Back"><ArrowIcon direction="left" /></Button>,
	},
};

// 右端の欄に札とボタンを置く
export const WithEnd: Story = {
	args: {
		logo,
		breadcrumbs,
		end: <>
			<Badge tone="running">Running</Badge>
			<Button square title="Play"><PlayIcon size={12} /></Button>
		</>,
	},
};
