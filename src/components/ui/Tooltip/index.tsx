import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useAnchoredPosition } from '../../../hooks/useAnchoredPosition';

import style from './index.module.scss';

import type { AnchorRect } from '../../../hooks/useAnchoredPosition';
import type { FocusEvent, PointerEvent, ReactNode } from 'react';

// ポインタを重ねてから説明を出すまでの時間（ms）。通り過ぎただけでは出さない
const SHOW_DELAY = 400;

// 対象と説明の間隔（px）
const GAP = 4;

export type TooltipProps = {
	// 浮かせる説明
	content: ReactNode;
	// 説明を付ける対象
	children: ReactNode;
};

// 浮かせる説明の箱。body の直下へ描き、スクロールする親に切り取られないようにする
const TooltipBubble = ( props: { id: string, anchor: AnchorRect, children: ReactNode } ) => {

	const anchored = useAnchoredPosition( props.anchor );

	return createPortal( <div ref={anchored.ref} id={props.id} role="tooltip" className={style.bubble} style={anchored.style}>
		{props.children}
	</div>, document.body );

};

// 対象にポインタを重ねるか、キーボードでフォーカスすると、短い説明を浮かせる
export const Tooltip = ( props: TooltipProps ) => {

	const id = useId();
	const targetRef = useRef<HTMLSpanElement>( null );
	const timerRef = useRef<number | undefined>( undefined );
	const [ anchor, setAnchor ] = useState<AnchorRect | null>( null );

	const clearTimer = () => {

		window.clearTimeout( timerRef.current );
		timerRef.current = undefined;

	};

	const show = () => {

		const target = targetRef.current;

		if ( ! target ) return;

		const rect = target.getBoundingClientRect();

		// 下・左端揃えに出し、はみ出すときは上・右端揃えへ折り返すよう、上下と左右を入れ替えて渡す
		setAnchor( { left: rect.right, top: rect.bottom + GAP, right: rect.left, bottom: rect.top - GAP } );

	};

	const hide = () => {

		clearTimer();
		setAnchor( null );

	};

	const onPointerEnter = ( event: PointerEvent ) => {

		// タッチには「重ねる」が無く、押したあとに出たままになるので出さない
		if ( event.pointerType === 'touch' ) return;

		clearTimer();
		timerRef.current = window.setTimeout( show, SHOW_DELAY );

	};

	const onFocus = ( event: FocusEvent ) => {

		// マウスで押してフォーカスが移っただけのときは出さない
		if ( ! event.target.matches( ':focus-visible' ) ) return;

		clearTimer();
		show();

	};

	// 待っている間に外されたら、外れたあとで出さない
	useEffect( () => {

		return () => {

			window.clearTimeout( timerRef.current );

		};

	}, [] );

	let bubbleElm = null;
	let describedBy: string | undefined = undefined;

	if ( anchor ) {

		bubbleElm = <TooltipBubble id={id} anchor={anchor}>{props.content}</TooltipBubble>;
		describedBy = id;

	}

	return <span ref={targetRef} className={style.tooltip} aria-describedby={describedBy} onPointerEnter={onPointerEnter} onPointerLeave={hide} onPointerDown={hide} onFocus={onFocus} onBlur={hide}>
		{props.children}
		{bubbleElm}
	</span>;

};
