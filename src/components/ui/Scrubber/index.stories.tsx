import { useState } from 'react';

import { Scrubber } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

// value は呼び出し側が持つ制御コンポーネントなので、story 側で状態を持たせて操作できるようにする
const ScrubberSample = ( props: ComponentProps<typeof Scrubber> ) => {

	const [ value, setValue ] = useState( props.value );

	return <Scrubber {...props} value={value} onChange={setValue} />;

};

const meta = {
	title: 'ui/Input/Scrubber',
	component: Scrubber,
	args: { value: 20, duration: 90, onChange: () => {} },
	render: ( args ) => <ScrubberSample {...args} />,
	// 札はバーの上に出るので、上に余白を取る
	decorators: [ ( Story ) => <div style={{ width: '240px', padding: '30px 10px 10px' }}><Story /></div> ],
} satisfies Meta<typeof Scrubber>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Basic: Story = {};

// 章の区切り。ホバーした位置の章の名前を札に出し、ドラッグ中は区切りに吸い付く
export const Markers: Story = {
	args: {
		markers: [
			{ time: 10, label: 'Intro' },
			{ time: 35, label: 'Verse' },
			{ time: 60, label: 'Chorus' },
			{ time: 80, label: 'Outro' },
		],
	},
};
