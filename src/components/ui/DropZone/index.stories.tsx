import { useState } from 'react';

import { DropZone } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

// 落としたファイルを見せるために state を持つので、component を渡さず render で立てる
const meta = {
	title: 'ui/DropZone',
	// 枠は親いっぱいに伸びるので、パネルの中に置いたときの大きさの枠を与える
	decorators: [ ( Story ) => <div style={{ width: '280px', height: '160px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// 落としたファイルと受け付けなかったファイルの名前を並べる
const Log = ( props: { dropped: string[]; rejected: string[] } ) => {

	return <div style={{ marginTop: '5px', fontSize: 'var(--or-font-xs)', color: 'var(--or-fg-subtle)' }}>
		<div>Dropped: {props.dropped.join( ', ' )}</div>
		<div>Rejected: {props.rejected.join( ', ' )}</div>
	</div>;

};

// File の一覧を名前の一覧にする
const toNames = ( files: File[] ): string[] => {

	const names: string[] = [];

	for ( const file of files ) {

		names.push( file.name );

	}

	return names;

};

const BasicPlayground = () => {

	const [ dropped, setDropped ] = useState<string[]>( [] );

	return <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
		<div style={{ flex: 1 }}>
			<DropZone label="Drop files here" hint="Any file" multiple onDrop={( files ) => setDropped( toNames( files ) )} />
		</div>
		<Log dropped={dropped} rejected={[]} />
	</div>;

};

// 点線の枠の中に label と hint を出し、その枠で受ける
export const Basic: Story = {
	render: () => <BasicPlayground />,
};

const WithChildrenPlayground = () => {

	const [ dropped, setDropped ] = useState<string[]>( [] );

	return <DropZone label="Drop to import" multiple onDrop={( files ) => setDropped( toNames( files ) )}>
		<div style={{ height: '100%', padding: '10px', color: 'var(--or-fg-subtle)' }}>
			<div>パネルの中身</div>
			<Log dropped={dropped} rejected={[]} />
		</div>
	</DropZone>;

};

// children 全体で受け、重ねている間だけ上に label を重ねて出す
export const WithChildren: Story = {
	render: () => <WithChildrenPlayground />,
};

const AcceptPlayground = () => {

	const [ dropped, setDropped ] = useState<string[]>( [] );
	const [ rejected, setRejected ] = useState<string[]>( [] );

	return <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
		<div style={{ flex: 1 }}>
			<DropZone
				label="Drop an image"
				hint="PNG / JPEG / ..."
				accept="image/*"
				rejectLabel="Images only"
				onDrop={( files ) => setDropped( toNames( files ) )}
				onReject={( files ) => setRejected( toNames( files ) )}
			/>
		</div>
		<Log dropped={dropped} rejected={rejected} />
	</div>;

};

// 画像だけを受ける。画像以外を重ねると rejectLabel を出し、落とすと onReject に渡す。multiple が無いので画像は先頭の 1 つだけ受ける
export const Accept: Story = {
	render: () => <AcceptPlayground />,
};
