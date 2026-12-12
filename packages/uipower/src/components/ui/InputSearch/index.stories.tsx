import { useState } from 'react';

import { InputSearch } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/InputSearch',
	component: InputSearch,
	decorators: [ ( Story ) => <div style={{ width: '260px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof InputSearch>;

export default meta;

type Story = StoryObj<typeof meta>;

const Stateful = ( props: { initial: string } ) => {

	const [ value, setValue ] = useState( props.initial );

	return <InputSearch value={value} onChange={setValue} placeholder="Filter" />;

};

export const Empty: Story = {
	args: { value: '', onChange: () => {}, placeholder: 'Filter' },
	render: () => <Stateful initial="" />,
};

export const Filled: Story = {
	args: { value: 'bloom', onChange: () => {}, placeholder: 'Filter' },
	render: () => <Stateful initial="bloom" />,
};
