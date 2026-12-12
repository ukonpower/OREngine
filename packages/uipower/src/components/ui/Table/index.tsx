import { useMemo } from 'react';

import { nextSelection, selectionModifiersOf } from '../../../lib/selection';

import style from './index.module.scss';

// 行の地を薄く塗る色。Badge の tone と同じ割り当て（danger は --or-accent-danger、ほかは --or-status-*）
export type TableRowTone = 'danger' | 'waiting' | 'running' | 'new';

export type TableColumn<T> = {
	key: string;
	title: string;
	// CSS grid の列の幅（'1fr'・'80px' など）。既定は '1fr'
	width?: string;
	// 見出しと値の寄せ。既定は 'start'
	align?: 'start' | 'end';
	render: ( row: T ) => React.ReactNode;
};

export type TableProps<T extends { id: string }> = {
	columns: TableColumn<T>[];
	rows: T[];
	rowTone?: ( row: T ) => TableRowTone | undefined;
	selectedIds?: ReadonlySet<string>;
	activeId?: string;
	// 渡したときだけ行を選べる
	onSelectionChange?: ( selectedIds: ReadonlySet<string>, activeId: string | undefined ) => void;
};

// 列をそろえて並べる表。見出しはスクロールする親の中で上に残る。並べ替え・列幅の変更は持たず、行は rows の順に出す
export const Table = <T extends { id: string }>( props: TableProps<T> ) => {

	// 見出しと各行は別々の grid なので、同じ列の幅の並びを渡してそろえる
	const columnWidths: string[] = [];

	for ( const column of props.columns ) {

		columnWidths.push( column.width ?? '1fr' );

	}

	const rowStyle: React.CSSProperties = { gridTemplateColumns: columnWidths.join( ' ' ) };

	// 範囲選択は rows の並びで決める
	const orderedIds = useMemo( () => {

		return props.rows.map( ( row ) => row.id );

	}, [ props.rows ] );

	const selectable = props.onSelectionChange !== undefined;

	const onClickRow = ( id: string, event: React.MouseEvent ) => {

		if ( ! props.onSelectionChange ) return;

		const current = { selectedIds: props.selectedIds ?? new Set<string>(), activeId: props.activeId };
		const next = nextSelection( orderedIds, current, id, selectionModifiersOf( event ) );

		props.onSelectionChange( next.selectedIds, next.activeId );

	};

	const headerCells: React.ReactNode[] = [];

	for ( const column of props.columns ) {

		headerCells.push( <div key={column.key} className={style.cell} role="columnheader" data-align={column.align ?? 'start'}>
			<div className={style.cellContent}>{column.title}</div>
		</div> );

	}

	const rowElements: React.ReactNode[] = [];

	for ( const row of props.rows ) {

		const cells: React.ReactNode[] = [];

		for ( const column of props.columns ) {

			cells.push( <div key={column.key} className={style.cell} role="cell" data-align={column.align ?? 'start'}>
				<div className={style.cellContent}>{column.render( row )}</div>
			</div> );

		}

		let tone: TableRowTone | undefined = undefined;

		if ( props.rowTone ) {

			tone = props.rowTone( row );

		}

		let onClick: ( ( event: React.MouseEvent ) => void ) | undefined = undefined;

		if ( selectable ) {

			onClick = ( event ) => onClickRow( row.id, event );

		}

		rowElements.push( <div
			key={row.id}
			className={style.row}
			role="row"
			style={rowStyle}
			data-tone={tone}
			data-selectable={selectable}
			data-selected={props.selectedIds?.has( row.id ) ?? false}
			data-active={row.id === props.activeId}
			onClick={onClick}
		>{cells}</div> );

	}

	return <div className={style.table} role="table">
		<div className={style.header} role="row" style={rowStyle}>{headerCells}</div>
		{rowElements}
	</div>;

};
