import { useState } from 'react';

import { Pagination } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Pagination',
	component: Pagination,
	decorators: [ ( Story ) => <div style={{ display: 'flex', justifyContent: 'flex-end', width: '420px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof Pagination>;

export default meta;

type Story = StoryObj<typeof meta>;

const noop = () => {};

export const Default: Story = {
	args: { page: 1, totalCount: 186, pageSize: 48, onChange: noop },
};

export const LastPage: Story = {
	args: { page: 4, totalCount: 186, pageSize: 48, onChange: noop },
};

// ページが多いときは途中の番号を省き、先頭と末尾を残す
export const ManyPages: Story = {
	args: { page: 10, totalCount: 960, pageSize: 48, onChange: noop },
};

export const Empty: Story = {
	args: { page: 1, totalCount: 0, pageSize: 48, onChange: noop },
};

// 今のページを持つのは親なので、ストーリーでも state で持つ
const Stateful = () => {

	const [ page, setPage ] = useState( 1 );

	return <Pagination page={page} totalCount={960} pageSize={48} onChange={setPage} />;

};

export const Interactive: Story = {
	args: { page: 1, totalCount: 960, pageSize: 48, onChange: noop },
	render: () => <Stateful />,
};
