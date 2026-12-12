import { useEffect, useRef, useState } from 'react';

import { useAnchoredPosition } from '../../../hooks/useAnchoredPosition';
import { CheckIcon } from '../CheckIcon';
import { ListItem } from '../ListItem';

import style from './index.module.scss';

import type { AnchorRect } from '../../../hooks/useAnchoredPosition';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';

// クリックで確定する葉。検索欄の Enter でも確定するので、マウスのイベントは渡さない
export type MenuLeaf = {
	label: string;
	// ラベルの左に置くアイコン
	icon?: ReactNode;
	onClick?: () => void;
	// 押せない見た目にし、押しても onClick を呼ばない
	disabled?: boolean;
	// 消すなど取り消しにくい操作の色にする
	danger?: boolean;
	// ラベルの右端に出すショートカットの表示。キーの割り当てはしない
	shortcut?: string;
	// 指定すると箱の左端にチェックの欄を取り、true のときチェックを出す。切り替えは onClick で使う側が行う
	checked?: boolean;
};

// サブメニューを開く枝
export type MenuBranch = {
	label: string;
	// ラベルの左に置くアイコン
	icon?: ReactNode;
	children: MenuItem[];
};

// 項目の間に引く区切り線
export type MenuSeparator = {
	separator: true;
};

export type MenuItem = MenuLeaf | MenuBranch | MenuSeparator;

export type MenuProps = {
	title?: string;
	items: MenuItem[];
	// false で先頭の検索欄を出さない（既定は true）
	searchable?: boolean;
};

// hover できる環境ではポインタの出入りでサブメニューを開閉し、できない環境ではクリックで切り替える
const canHover = () => window.matchMedia( "(hover: hover)" ).matches;

// メニューの1項目。枝は項目の右側にサブメニューを開き、右に入らなければ左側へ折り返す。checkColumn で左端にチェックの欄を取る
const MenuNode = ( props: { item: MenuLeaf | MenuBranch, checkColumn: boolean } ) => {

	const item = props.item;

	const nodeRef = useRef<HTMLDivElement>( null );
	const [ subAnchor, setSubAnchor ] = useState<AnchorRect | null>( null );

	const isBranch = "children" in item;

	let disabled = false;

	if ( ! isBranch && item.disabled === true ) {

		disabled = true;

	}

	let danger = false;

	if ( ! isBranch && item.danger === true ) {

		danger = true;

	}

	const openSub = () => {

		const rect = nodeRef.current?.getBoundingClientRect();

		if ( ! rect ) return;

		setSubAnchor( { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } );

	};

	const closeSub = () => {

		setSubAnchor( null );

	};

	const onClick = ( event: MouseEvent ) => {

		if ( ! isBranch ) {

			if ( disabled ) return;

			if ( item.onClick ) item.onClick();

			return;

		}

		// 親の枝まで伝わると開いた先が畳まれてしまうので止める
		event.stopPropagation();

		if ( subAnchor ) {

			closeSub();

		} else {

			openSub();

		}

	};

	let onPointerEnter = undefined;
	let onPointerLeave = undefined;

	if ( isBranch && canHover() ) {

		onPointerEnter = openSub;
		onPointerLeave = closeSub;

	}

	let subElm = null;

	if ( isBranch && subAnchor ) {

		// サブメニューはこの項目の子要素にしておく。fixed でも DOM 上は子なので、
		// ポインタがサブメニューへ移っても pointerleave にならない
		subElm = <MenuBox anchor={subAnchor} items={item.children} />;

	}

	let checkElm = null;

	if ( props.checkColumn ) {

		let checkMark = null;

		if ( ! isBranch && item.checked === true ) {

			checkMark = <CheckIcon />;

		}

		checkElm = <span className={style.item_check}>{checkMark}</span>;

	}

	let iconElm = null;

	if ( item.icon ) {

		iconElm = <span className={style.item_icon}>{item.icon}</span>;

	}

	let shortcutElm = null;

	if ( ! isBranch && item.shortcut ) {

		shortcutElm = <span className={style.item_shortcut}>{item.shortcut}</span>;

	}

	// ListItem は data 属性を受けないので、押せない見た目・危険の色は外側の要素の属性から付ける
	return <div ref={nodeRef} className={style.node} data-disabled={disabled} data-danger={danger} onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave} onClick={onClick}>
		<ListItem className={style.item}>
			{checkElm}
			{iconElm}
			<span className={style.item_label}>{item.label}</span>
			{shortcutElm}
			{isBranch && <span className={style.item_arrow}>›</span>}
		</ListItem>
		{subElm}
	</div>;

};

// 先頭・末尾の区切り線を除き、続けて並んだ区切り線を 1 本にまとめる
const tidySeparators = ( items: MenuItem[] ) => {

	const tidied: MenuItem[] = [];
	let pendingSeparator: MenuSeparator | null = null;

	for ( const item of items ) {

		if ( "separator" in item ) {

			if ( tidied.length > 0 ) {

				pendingSeparator = item;

			}

			continue;

		}

		if ( pendingSeparator ) {

			tidied.push( pendingSeparator );
			pendingSeparator = null;

		}

		tidied.push( item );

	}

	return tidied;

};

// checked を指定した葉が箱の中に 1 つでもあるか
const hasCheckableLeaf = ( items: MenuItem[] ) => {

	for ( const item of items ) {

		if ( "separator" in item || "children" in item ) continue;

		if ( item.checked !== undefined ) return true;

	}

	return false;

};

// 項目を縦に並べた箱。anchor を渡すとサブメニューとしてその右側に浮く。header はタイトルと項目の間に置く
const MenuBox = ( props: { title?: string, header?: ReactNode, items: MenuItem[], anchor?: AnchorRect } ) => {

	const anchored = useAnchoredPosition( props.anchor );

	const items = tidySeparators( props.items );

	// チェックの有無で項目ごとにラベルの位置がずれないよう、欄は箱の全項目にそろえて取る
	const checkColumn = hasCheckableLeaf( items );

	const nodeElms: ReactNode[] = [];

	for ( let i = 0; i < items.length; i ++ ) {

		const item = items[ i ];

		if ( "separator" in item ) {

			nodeElms.push( <div key={i} className={style.separator} /> );

			continue;

		}

		nodeElms.push( <MenuNode key={i} item={item} checkColumn={checkColumn} /> );

	}

	return <div ref={anchored.ref} className={style.menu} style={anchored.style}>
		{props.title && <div className={style.title}>{props.title}</div>}
		{props.header}
		<div className={style.list}>{nodeElms}</div>
	</div>;

};

// 検索語を名前に含む葉を階層を無視して集める。どこにある項目か分かるよう、表示名の前に親の枝の名前を付ける。区切り線は結果に入れない
const searchLeaves = ( items: MenuItem[], query: string, parents: string[], hits: MenuLeaf[] ) => {

	for ( const item of items ) {

		if ( "separator" in item ) continue;

		if ( "children" in item ) {

			searchLeaves( item.children, query, [ ...parents, item.label ], hits );

			continue;

		}

		if ( ! item.label.toLowerCase().includes( query ) ) continue;

		const pathLabels = [ ...parents, item.label ];

		hits.push( {
			label: pathLabels.join( " ▸ " ),
			icon: item.icon,
			onClick: item.onClick,
			disabled: item.disabled,
			shortcut: item.shortcut,
			checked: item.checked,
		} );

	}

	return hits;

};

// 押せる葉のうち先頭を返す。検索欄の Enter で実行する項目
const findFirstEnabledLeaf = ( items: MenuItem[] ) => {

	for ( const item of items ) {

		if ( "separator" in item || "children" in item ) continue;

		if ( item.disabled === true ) continue;

		return item;

	}

	return null;

};

// 階層メニュー。Popover に open して使う。
// 先頭の検索欄は開いた時点でフォーカスするので、そのままタイプして絞り込み、Enter で先頭の項目を確定できる（Blender と同じ）
export const Menu = ( props: MenuProps ) => {

	if ( props.searchable === false ) {

		return <MenuBox title={props.title} items={props.items} />;

	}

	return <SearchableMenu title={props.title} items={props.items} />;

};

// 検索欄つきのメニュー。フックを持つので、検索欄なしの場合と部品を分けている
const SearchableMenu = ( props: { title?: string, items: MenuItem[] } ) => {

	const [ query, setQuery ] = useState( '' );
	const inputRef = useRef<HTMLInputElement>( null );

	useEffect( () => {

		// Popover は開いた直後に位置を合わせるので、フォーカスでスクロールさせない
		inputRef.current?.focus( { preventScroll: true } );

	}, [] );

	const normalizedQuery = query.trim().toLowerCase();

	let items = props.items;

	if ( normalizedQuery !== '' ) {

		items = searchLeaves( props.items, normalizedQuery, [], [] );

	}

	const onKeyDown = ( e: KeyboardEvent<HTMLInputElement> ) => {

		if ( e.key !== 'Enter' || e.nativeEvent.isComposing ) return;

		if ( normalizedQuery === '' ) return;

		const first = findFirstEnabledLeaf( items );

		if ( first && first.onClick ) first.onClick();

	};

	const search = <input
		ref={inputRef}
		className={style.search}
		type="text"
		placeholder="Search"
		size={1}
		value={query}
		onChange={( e ) => setQuery( e.target.value )}
		onKeyDown={onKeyDown}
	/>;

	return <MenuBox title={props.title} header={search} items={items} />;

};
