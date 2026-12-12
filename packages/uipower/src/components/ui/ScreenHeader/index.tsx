import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useAnchoredPosition } from '../../../hooks/useAnchoredPosition';
import { collapseBreadcrumbs } from '../../../lib/breadcrumbCollapse';
import { Menu } from '../Menu';

import style from './index.module.scss';

import type { AnchorRect } from '../../../hooks/useAnchoredPosition';
import type { BreadcrumbCollapse, BreadcrumbMeasure } from '../../../lib/breadcrumbCollapse';
import type { MenuItem } from '../Menu';
import type { ReactNode } from 'react';

// パンくずの1階層
export type ScreenHeaderBreadcrumb = {
	label: string;
	onClick?: () => void;
};

export type ScreenHeaderProps = {
	// 左端に置くロゴ
	logo?: ReactNode;
	// ロゴの右に置く欄（1つ上の画面へ戻るボタンなど）。中身の部品は使う側が置く
	start?: ReactNode;
	// ロゴに続けて置くパンくず。末尾が今いる階層
	breadcrumbs: ScreenHeaderBreadcrumb[];
	// 右端の欄。中身の部品は使う側が置く
	end?: ReactNode;
};

/*-------------------------------
	Measure
-------------------------------*/

// 計測用の行から項目・区切り・「…」の幅を読む。区切りの幅には前後の間隔を足す
const readMeasure = ( trail: HTMLElement, row: HTMLElement ): BreadcrumbMeasure => {

	let gap = parseFloat( getComputedStyle( row ).columnGap );

	if ( Number.isNaN( gap ) ) {

		gap = 0;

	}

	const itemWidths: number[] = [];
	const itemElms = row.querySelectorAll( '[data-measure="item"]' );

	for ( const elm of itemElms ) {

		itemWidths.push( elm.getBoundingClientRect().width );

	}

	let separatorWidth = 0;
	const separatorElm = row.querySelector( '[data-measure="separator"]' );

	if ( separatorElm ) {

		separatorWidth = separatorElm.getBoundingClientRect().width + gap * 2;

	}

	let ellipsisWidth = 0;
	const ellipsisElm = row.querySelector( '[data-measure="ellipsis"]' );

	if ( ellipsisElm ) {

		ellipsisWidth = ellipsisElm.getBoundingClientRect().width;

	}

	return { itemWidths, separatorWidth, ellipsisWidth, availableWidth: trail.clientWidth };

};

/*-------------------------------
	Parts
-------------------------------*/

// パンくずの1項目。末尾は今いる階層なので押せない。それ以外は onClick があれば押せる
const BreadcrumbItem = ( props: { crumb: ScreenHeaderBreadcrumb, current: boolean, shrink: boolean } ) => {

	if ( props.current ) {

		return <span className={style.item} data-current="true" data-shrink={props.shrink}>{props.crumb.label}</span>;

	}

	if ( props.crumb.onClick ) {

		return <button type="button" className={style.item} data-clickable="true" onClick={props.crumb.onClick}>{props.crumb.label}</button>;

	}

	return <span className={style.item}>{props.crumb.label}</span>;

};

// 「…」の下に浮かせる、省いた階層のメニュー。外を押すと閉じる
// パネルの中に置かれても重なり順で負けないよう body の直下へ描く（Modal と同じ）
const CollapsedMenu = ( props: { anchor: AnchorRect, items: MenuItem[], onClose: () => void } ) => {

	const anchored = useAnchoredPosition( props.anchor );

	return createPortal( <div className={style.menuLayer}>
		<div className={style.menuBackdrop} onClick={props.onClose} />
		<div ref={anchored.ref} style={anchored.style}>
			<Menu items={props.items} searchable={false} />
		</div>
	</div>, document.body );

};

/*-------------------------------
	ScreenHeader
-------------------------------*/

// エディタ全体の上の帯。左にロゴとパンくず、右端に操作を置く。幅が足りなければ間の階層を「…」にまとめる
export const ScreenHeader = ( props: ScreenHeaderProps ) => {

	const trailRef = useRef<HTMLElement>( null );
	const measureRef = useRef<HTMLDivElement>( null );

	const [ measure, setMeasure ] = useState<BreadcrumbMeasure | null>( null );
	const [ menuAnchor, setMenuAnchor ] = useState<AnchorRect | null>( null );

	const breadcrumbs = props.breadcrumbs;

	const labels: string[] = [];

	for ( const crumb of breadcrumbs ) {

		labels.push( crumb.label );

	}

	// 項目の幅は文字で決まるので、文字が変わったときだけ測り直す
	const labelsKey = labels.join( '\n' );

	useLayoutEffect( () => {

		const trail = trailRef.current;
		const row = measureRef.current;

		if ( ! trail || ! row ) return;

		const update = () => {

			setMeasure( readMeasure( trail, row ) );

		};

		update();

		const observer = new ResizeObserver( update );
		observer.observe( trail );

		return () => {

			observer.disconnect();

		};

	}, [ labelsKey ] );

	// 測るまでは省かずに並べる
	let collapse: BreadcrumbCollapse = { hiddenCount: 0, shrinkLast: false };

	if ( measure ) {

		collapse = collapseBreadcrumbs( measure );

	}

	const closeMenu = () => {

		setMenuAnchor( null );

	};

	// 省いた階層を上から順にメニューの項目にする。選んだらメニューを閉じてから項目の onClick を呼ぶ
	const hiddenCrumbs = breadcrumbs.slice( 1, 1 + collapse.hiddenCount );
	const menuItems: MenuItem[] = [];

	for ( const crumb of hiddenCrumbs ) {

		menuItems.push( {
			label: crumb.label,
			onClick: () => {

				closeMenu();

				if ( crumb.onClick ) crumb.onClick();

			},
		} );

	}

	const onEllipsisClick = ( event: React.MouseEvent<HTMLButtonElement> ) => {

		const rect = event.currentTarget.getBoundingClientRect();

		// 下・左端揃えに出し、はみ出すときは上・右端揃えへ折り返すよう、上下と左右を入れ替えて渡す
		setMenuAnchor( { left: rect.right, top: rect.bottom, right: rect.left, bottom: rect.top } );

	};

	/*-------------------------------
		Trail
	-------------------------------*/

	const lastIndex = breadcrumbs.length - 1;
	const trailElms: ReactNode[] = [];

	for ( let i = 0; i < breadcrumbs.length; i ++ ) {

		const hidden = i >= 1 && i <= collapse.hiddenCount;

		if ( hidden ) continue;

		if ( i > 0 ) {

			trailElms.push( <span key={`separator-${i}`} className={style.separator}>›</span> );

		}

		const current = i === lastIndex;
		const shrink = current && collapse.shrinkLast;

		trailElms.push( <BreadcrumbItem key={`item-${i}`} crumb={breadcrumbs[ i ]} current={current} shrink={shrink} /> );

		// 先頭の直後に、省いた階層をまとめる「…」を置く
		if ( i === 0 && collapse.hiddenCount > 0 ) {

			trailElms.push( <span key="separator-ellipsis" className={style.separator}>›</span> );
			trailElms.push( <button key="ellipsis" type="button" className={style.item} data-clickable="true" onClick={onEllipsisClick}>…</button> );

		}

	}

	// 計測用の行。全項目と区切り・「…」を1つずつ、見えないように並べる
	const measureElms: ReactNode[] = [];

	for ( let i = 0; i < breadcrumbs.length; i ++ ) {

		measureElms.push( <span key={`item-${i}`} className={style.item} data-measure="item">{breadcrumbs[ i ].label}</span> );

	}

	measureElms.push( <span key="separator" className={style.separator} data-measure="separator">›</span> );
	measureElms.push( <span key="ellipsis" className={style.item} data-measure="ellipsis">…</span> );

	let logoElm = null;

	if ( props.logo ) {

		logoElm = <div className={style.logo}>{props.logo}</div>;

	}

	let startElm = null;

	if ( props.start ) {

		startElm = <div className={style.start}>{props.start}</div>;

	}

	let endElm = null;

	if ( props.end ) {

		endElm = <div className={style.end}>{props.end}</div>;

	}

	let menuElm = null;

	if ( menuAnchor && menuItems.length > 0 ) {

		menuElm = <CollapsedMenu anchor={menuAnchor} items={menuItems} onClose={closeMenu} />;

	}

	return <header className={style.screenHeader}>
		{logoElm}
		{startElm}
		<nav ref={trailRef} className={style.trail}>
			{trailElms}
			<div ref={measureRef} className={style.measure} aria-hidden="true">{measureElms}</div>
		</nav>
		{endElm}
		{menuElm}
	</header>;

};
