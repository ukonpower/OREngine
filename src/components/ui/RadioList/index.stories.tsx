import { useState } from 'react';

import { RadioList } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Input/RadioList',
	component: RadioList,
	decorators: [ ( Story ) => <div style={{ width: '280px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof RadioList>;

export default meta;

type Story = StoryObj<typeof meta>;

type ExportFormat = "png" | "jpeg" | "webp";

// 選んだ値を持つのは親なので、ストーリーでも state で持って切り替えられるようにする
const Stateful = () => {

	const [ value, setValue ] = useState<ExportFormat>( "png" );

	return <RadioList
		options={[
			{ value: "png", label: "PNG", description: "Lossless. Keeps transparency." },
			{ value: "jpeg", label: "JPEG", description: "Smaller files. No transparency." },
			{ value: "webp", label: "WebP", description: "Smallest files. Keeps transparency, but some older tools cannot open it." },
		]}
		value={value}
		onChange={setValue}
	/>;

};

export const Default: Story = {
	args: { options: [], value: "", onChange: () => {} },
	render: () => <Stateful />,
};

const StatefulWithoutDescription = () => {

	const [ value, setValue ] = useState<"left" | "center" | "right">( "center" );

	return <RadioList
		options={[
			{ value: "left", label: "Left" },
			{ value: "center", label: "Center" },
			{ value: "right", label: "Right" },
		]}
		value={value}
		onChange={setValue}
	/>;

};

// description は省ける
export const WithoutDescription: Story = {
	args: { options: [], value: "", onChange: () => {} },
	render: () => <StatefulWithoutDescription />,
};
