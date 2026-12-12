import { clampPage, pageCountOf, pageRangeLabelOf, pageRangeOf, pageSlotsOf } from '../../../lib/pagination';

import style from './index.module.scss';

import type { ReactNode } from 'react';

export type PaginationProps = {
	// 今のページ（1始まり）
	page: number;
	// 全体の件数
	totalCount: number;
	// 1ページの件数
	pageSize: number;
	// 押されたページ（1始まり）を返す
	onChange: ( page: number ) => void;
	// 前へ・次へのボタンの説明（title と読み上げに使う）
	previousTitle?: string;
	nextTitle?: string;
};

// 一覧のページ送り。今のページに入る範囲の文字と、前へ・番号・次へのボタンを横に並べる
export const Pagination = ( props: PaginationProps ) => {

	const pageCount = pageCountOf( props.totalCount, props.pageSize );
	const page = clampPage( props.page, pageCount );
	const range = pageRangeOf( page, props.pageSize, props.totalCount );
	const rangeLabel = pageRangeLabelOf( range, props.totalCount );
	const slots = pageSlotsOf( page, pageCount );

	const previousTitle = props.previousTitle ?? 'Previous';
	const nextTitle = props.nextTitle ?? 'Next';

	const slotElms: ReactNode[] = [];

	for ( let index = 0; index < slots.length; index ++ ) {

		const slot = slots[ index ];

		if ( slot === 'gap' ) {

			slotElms.push( <span key={`gap-${index}`} className={style.gap}>…</span> );
			continue;

		}

		const current = slot === page;

		let ariaCurrent: 'page' | undefined = undefined;

		if ( current ) {

			ariaCurrent = 'page';

		}

		slotElms.push( <button key={slot} type="button" className={style.button} data-active={current} aria-current={ariaCurrent} onClick={() => props.onChange( slot )}>{slot}</button> );

	}

	return <div className={style.pagination}>
		<span className={style.range}>{rangeLabel}</span>
		<nav className={style.buttons}>
			<button type="button" className={style.button} title={previousTitle} aria-label={previousTitle} disabled={page <= 1} onClick={() => props.onChange( page - 1 )}>‹</button>
			{slotElms}
			<button type="button" className={style.button} title={nextTitle} aria-label={nextTitle} disabled={page >= pageCount} onClick={() => props.onChange( page + 1 )}>›</button>
		</nav>
	</div>;

};
