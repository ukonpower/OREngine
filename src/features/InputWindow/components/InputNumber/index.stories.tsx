import { useState } from 'react';

import { withInputWindow } from '@storybook-support/decorators/withInputWindow';

import { InputNumber } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

// value は呼び出し側が持つ制御コンポーネントなので、story 側で状態を持たせて操作できるようにする
const NumberSample = ( props: ComponentProps<typeof InputNumber> ) => {

	const [ value, setValue ] = useState( props.value );

	return <InputNumber {...props} value={value} onChange={setValue} />;

};

const meta = {
	title: 'ui/Input/InputNumber',
	component: InputNumber,
	args: { value: 1.234 },
	render: ( args ) => <NumberSample {...args} />,
	// 配列の先頭が内側。InputNumber は useInputWindow を通るので Provider で包む
	decorators: [
		( Story ) => <div style={{ width: '160px', padding: '10px' }}><Story /></div>,
		withInputWindow,
	],
} satisfies Meta<typeof InputNumber>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithRange: Story = {
	args: { value: 0.5, step: 0.1, min: 0, max: 1 },
};

export const Int: Story = {
	args: { value: 8, step: 1, min: 1, max: 64, int: true },
};

export const Precision: Story = {
	args: { value: 3.14159265, precision: 5 },
};

// unit は枠の右端に表示だけする。スピンボタンがあるときはその左に置く
export const Unit: Story = {
	args: { value: 1.5, step: 0.1, unit: 's' },
};

// 範囲の塗りと単位を合わせたとき
export const UnitWithRange: Story = {
	args: { value: 50, step: 1, min: 0, max: 100, int: true, unit: '%' },
};

export const UnitReadOnly: Story = {
	args: { value: 128, readOnly: true, unit: 'px' },
};

// Vector の一括入力で選ばれている軸の見た目
export const Selected: Story = {
	args: { value: 42, selected: true },
};

export const ReadOnly: Story = {
	args: { value: 42, readOnly: true },
};

export const Disabled: Story = {
	args: { value: 42, disabled: true },
};
