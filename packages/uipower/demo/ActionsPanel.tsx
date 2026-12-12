import { useState } from 'react';

import { Block, Button, Dialog, Menu, Modal, Panel, PauseIcon, PlayIcon, PlusIcon, usePopover } from '../src';

// ボタンの種類と、ボタンから開く Menu（Popover）・Modal・Dialog を並べるパネル
export const ActionsPanel = () => {

	const { open, closeAll } = usePopover();
	const [ playing, setPlaying ] = useState( false );
	const [ modalOpen, setModalOpen ] = useState( false );
	const [ dialogOpen, setDialogOpen ] = useState( false );

	const openMenu = ( event: React.MouseEvent<HTMLButtonElement> ) => {

		const anchor = event.currentTarget.getBoundingClientRect();

		open( <Menu title="Add Entity" items={[
			{ label: 'Empty', onClick: closeAll },
			{ label: 'Built-in', children: [ { label: 'Light', onClick: closeAll }, { label: 'Camera', onClick: closeAll } ] },
			{ label: 'Samples', children: [ { label: 'SpiralLine', onClick: closeAll } ] },
			{ separator: true },
			{ label: 'Delete', shortcut: 'X', danger: true, onClick: closeAll },
		]} />, anchor );

	};

	let playIcon = <PlayIcon />;

	if ( playing ) {

		playIcon = <PauseIcon />;

	}

	let modal = null;

	if ( modalOpen ) {

		modal = <Modal
			title="Scenes"
			note="demo"
			width={320}
			onClose={() => setModalOpen( false )}
			footer={<Button onClick={() => setModalOpen( false )}>Close</Button>}
		>
			Modal は body の直下に描かれる。
		</Modal>;

	}

	let dialog = null;

	if ( dialogOpen ) {

		dialog = <Dialog
			title='Delete "noise.png"'
			detail="This cannot be undone."
			width={320}
			actions={[
				{ label: 'Cancel', onClick: () => setDialogOpen( false ) },
				{ label: 'Delete', variant: 'dangerSolid', onClick: () => setDialogOpen( false ) },
			]}
			onClose={() => setDialogOpen( false )}
		>
			This file will be removed from the project.
		</Dialog>;

	}

	return (
		<Panel>
			<Block label="Button">
				<div style={{ display: 'flex', gap: 'var(--or-space)', flexWrap: 'wrap' }}>
					<Button>Default</Button>
					<Button active={true}>Active</Button>
					<Button disabled={true}>Disabled</Button>
					<Button variant="primary">Primary</Button>
					<Button variant="danger">Danger</Button>
					<Button variant="dangerSolid">DangerSolid</Button>
					<Button square={true} title="Play" active={playing} onClick={() => setPlaying( ! playing )}>{playIcon}</Button>
					<Button square={true} title="Add"><PlusIcon /></Button>
				</div>
			</Block>
			<Block label="Overlay">
				<div style={{ display: 'flex', gap: 'var(--or-space)', flexWrap: 'wrap' }}>
					<Button onClick={openMenu}>Open Menu</Button>
					<Button onClick={() => setModalOpen( true )}>Open Modal</Button>
					<Button variant="danger" onClick={() => setDialogOpen( true )}>Open Dialog</Button>
				</div>
			</Block>
			{modal}
			{dialog}
		</Panel>
	);

};
