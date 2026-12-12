import { useState } from 'react';

import { CursorIcon } from '../CursorIcon';
import { MeshIcon } from '../MeshIcon';
import { PlusIcon } from '../PlusIcon';

import { ToolGroup } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/ToolGroup',
	component: ToolGroup,
	// タブの列の地（--or-surface-raised）の上に置く部品なので、その地と高さの枠を与える
	decorators: [ ( Story ) => <div style={{ display: 'flex', alignItems: 'center', height: 'var(--or-tab-height)', padding: '0 var(--or-space)', margin: '10px', backgroundColor: 'var(--or-surface-raised)' }}><Story /></div> ],
} satisfies Meta<typeof ToolGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

// 選んだ値を持つのは親なので、ストーリーでも state で持って切り替えられるようにする
const Stateful = () => {

	const [ value, setValue ] = useState<"select" | "draw" | "mesh">( "select" );

	return <ToolGroup
		options={[
			{ value: "select", icon: <CursorIcon />, title: "Select" },
			{ value: "draw", icon: <PlusIcon />, title: "Draw" },
			{ value: "mesh", icon: <MeshIcon />, title: "Mesh" },
		]}
		value={value}
		onChange={setValue}
	/>;

};

export const Default: Story = {
	args: { options: [], value: "", onChange: () => {} },
	render: () => <Stateful />,
};

const StatefulWithLabel = () => {

	const [ value, setValue ] = useState<"select" | "draw">( "select" );

	return <ToolGroup
		options={[
			{ value: "select", icon: <CursorIcon />, label: "Select" },
			{ value: "draw", icon: <PlusIcon />, label: "Draw" },
		]}
		value={value}
		onChange={setValue}
	/>;

};

// アイコンの右に文字を出す
export const WithLabel: Story = {
	args: { options: [], value: "", onChange: () => {} },
	render: () => <StatefulWithLabel />,
};
