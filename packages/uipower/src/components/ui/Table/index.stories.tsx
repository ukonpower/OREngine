import { useState } from 'react';

import { Table } from '.';

import type { TableColumn, TableRowTone } from '.';
import type { Meta, StoryObj } from '@storybook/react-vite';

type CheckResult = {
	id: string;
	name: string;
	status: TableRowTone | undefined;
	message: string;
	time: number;
};

const STATUS_LABELS: Record<TableRowTone, string> = {
	danger: 'Error',
	waiting: 'Waiting',
	running: 'Running',
	new: 'New',
};

const STATUS_COLORS: Record<TableRowTone, string> = {
	danger: 'var(--or-accent-danger)',
	waiting: 'var(--or-status-waiting)',
	running: 'var(--or-status-running)',
	new: 'var(--or-status-new)',
};

// 状態の札は Badge の代わりに文字で置く
const renderStatus = ( row: CheckResult ) => {

	if ( row.status === undefined ) {

		return <span style={{ color: 'var(--or-fg-subtle)' }}>OK</span>;

	}

	return <span style={{ color: STATUS_COLORS[ row.status ] }}>{STATUS_LABELS[ row.status ]}</span>;

};

const COLUMNS: TableColumn<CheckResult>[] = [
	{ key: 'name', title: 'Name', width: '140px', render: ( row ) => row.name },
	{ key: 'status', title: 'Status', width: '70px', render: renderStatus },
	{ key: 'message', title: 'Message', render: ( row ) => row.message },
	{ key: 'time', title: 'Time', width: '60px', align: 'end', render: ( row ) => `${row.time}ms` },
];

const ROWS: CheckResult[] = [
	{ id: 'mesh', name: 'OREngineCube', status: undefined, message: 'Geometry is valid', time: 12 },
	{ id: 'material', name: 'BasicMaterial', status: 'danger', message: 'Shader failed to compile: undefined variable "uTime"', time: 48 },
	{ id: 'texture', name: 'noise.png', status: 'waiting', message: 'Waiting for upload', time: 0 },
	{ id: 'bake', name: 'LightBake', status: 'running', message: 'Baking lightmap', time: 1520 },
	{ id: 'camera', name: 'MainCamera', status: 'new', message: 'Added since last check', time: 3 },
	{ id: 'light', name: 'DirectionalLight', status: undefined, message: 'Shadow map size is 1024', time: 5 },
];

// 行の数を増やして見出しの固定を見る
const createLongRows = ( count: number ) => {

	const rows: CheckResult[] = [];

	for ( let index = 0; index < count; index ++ ) {

		const source = ROWS[ index % ROWS.length ];

		rows.push( { ...source, id: `${source.id}-${index}`, name: `${source.name}_${index}` } );

	}

	return rows;

};

const LONG_ROWS = createLongRows( 60 );

const toneOf = ( row: CheckResult ) => {

	return row.status;

};

// 選択を持つのは親なので、ストーリーでも state で持つ
const Selectable = ( props: { rows: CheckResult[] } ) => {

	const [ selectedIds, setSelectedIds ] = useState<ReadonlySet<string>>( new Set( [ 'material', 'texture' ] ) );
	const [ activeId, setActiveId ] = useState<string | undefined>( 'texture' );

	return <Table
		columns={COLUMNS}
		rows={props.rows}
		rowTone={toneOf}
		selectedIds={selectedIds}
		activeId={activeId}
		onSelectionChange={( nextSelectedIds, nextActiveId ) => {

			setSelectedIds( nextSelectedIds );
			setActiveId( nextActiveId );

		}}
	/>;

};

const meta = {
	title: 'ui/Table',
	component: Table,
	decorators: [ ( Story ) => <div style={{ width: '480px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof Table>;

export default meta;

type Story = StoryObj<typeof meta>;

const EMPTY_ARGS = { columns: [], rows: [] };

export const Basic: Story = {
	args: EMPTY_ARGS,
	render: () => <Table columns={COLUMNS} rows={ROWS} />,
};

// tone の行は Badge と同じ色を薄めた地にする
export const Tone: Story = {
	args: EMPTY_ARGS,
	render: () => <Table columns={COLUMNS} rows={ROWS} rowTone={toneOf} />,
};

// クリックでその1行、Ctrl / Cmd で足し引き、Shift でアクティブからの範囲を選ぶ。選んだ行の地は tone より優先する
export const SelectableRows: Story = {
	name: 'Selectable',
	args: EMPTY_ARGS,
	render: () => <Selectable rows={ROWS} />,
};

// スクロールする親の中で見出しが上に残る
export const Long: Story = {
	args: EMPTY_ARGS,
	decorators: [ ( Story ) => <div style={{ height: '240px', overflowY: 'auto' }}><Story /></div> ],
	render: () => <Selectable rows={LONG_ROWS} />,
};
