import { useState } from 'react';

import { Block, Button, Chip, EmptyState, InfoIcon, Pagination, Panel, ProgressBar, Skeleton, Tooltip } from '../src';

const TAGS = [ 'main', 'draft', 'archive' ];

const ROW_STYLE: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 'var(--or-space)', flexWrap: 'wrap' };

// 状態を知らせる部品（札・説明・ページ送り・進み具合・読み込み中・空）を並べるパネル
export const FeedbackPanel = () => {

	const [ activeTag, setActiveTag ] = useState( 'main' );
	const [ page, setPage ] = useState( 1 );
	const [ progress, setProgress ] = useState( 0.4 );

	const chipElms: React.ReactNode[] = [];

	for ( const tag of TAGS ) {

		chipElms.push( <Chip key={tag} variant="outline" active={tag === activeTag} onClick={() => setActiveTag( tag )}>{tag}</Chip> );

	}

	// 押すたびに 20% ずつ進め、終わりまで行ったら最初へ戻す
	const advance = () => {

		if ( progress >= 1 ) {

			setProgress( 0 );
			return;

		}

		setProgress( Math.min( 1, progress + 0.2 ) );

	};

	return (
		<Panel>
			<Block label="Chip">
				<div style={ROW_STYLE}>
					{chipElms}
					<Chip tone="waiting" onClick={() => {}}>waiting</Chip>
					<Chip tone="new" onRemove={() => {}} removeTitle="Remove">new</Chip>
					<Chip variant="outline" struck={true}>removed</Chip>
				</div>
			</Block>
			<Block label="Tooltip">
				<div style={ROW_STYLE}>
					<Tooltip content="Shown on hover or keyboard focus.">
						<Button>Hover me</Button>
					</Tooltip>
					<Tooltip content="A short note about the setting next to this mark.">
						<InfoIcon />
					</Tooltip>
				</div>
			</Block>
			<Block label="Pagination">
				<Pagination page={page} totalCount={960} pageSize={48} onChange={setPage} />
			</Block>
			<Block label="ProgressBar">
				<div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--or-space)' }}>
					<ProgressBar value={progress} />
					<ProgressBar />
					<div style={ROW_STYLE}>
						<Button onClick={advance}>Advance</Button>
					</div>
				</div>
			</Block>
			<Block label="Skeleton">
				<div style={{ display: 'grid', gridTemplateColumns: 'repeat( 4, minmax( 0, 1fr ) )', gap: 'var(--or-space)' }}>
					<Skeleton aspectRatio={1} />
					<Skeleton aspectRatio={1} />
					<Skeleton aspectRatio={1} />
					<Skeleton aspectRatio={1} />
				</div>
			</Block>
			<Block label="EmptyState">
				<div style={{ height: '120px' }}>
					<EmptyState title="No assets yet" description="Import images to start." action={<Button>Import</Button>} frame={true} />
				</div>
			</Block>
		</Panel>
	);

};
