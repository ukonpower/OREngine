import { Button } from '../Button';

import { Label } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Label',
	component: Label,
	decorators: [ ( Story ) => <div style={{ width: '240px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof Label>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { title: 'name', children: <Button>select</Button> },
};

export const AlignRight: Story = {
	args: { title: 'x', labelAlign: 'right', children: <Button>select</Button> },
};

export const Vertical: Story = {
	args: { title: 'material', vertical: true, children: <Button>select</Button> },
};

export const LongTitle: Story = {
	args: { title: 'directionalLightShadowBias', children: <Button>select</Button> },
};

// hint は中身の下に補足の 1 行を出す。長いときは折り返す
export const Hint: Story = {
	args: { title: 'bias', hint: 'Raise this when shadow acne appears on flat surfaces.', children: <Button>select</Button> },
};

// 縦並びでも中身の下に出る
export const HintVertical: Story = {
	args: { title: 'material', vertical: true, hint: 'Shared by all meshes in this entity.', children: <Button>select</Button> },
};

// split は見出しを右寄せの列にして値と隣り合わせる。decorator は右端の印の列
export const Split: Story = {
	args: { title: 'threshold', split: true, decorator: null, children: <Button>select</Button> },
};
