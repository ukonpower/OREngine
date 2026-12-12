import { useEffect, useRef } from 'react';

// 長押しとみなすまでの時間（ms）。iOS・Android の長押しメニューが出るまでの時間に合わせている
const LONG_PRESS_MS = 500;

// 指のぶれとして許す移動量（px）。これより動いたらタブヘッダーの横スクロールとみなして長押しをやめる
const MOVE_TOLERANCE = 8;

// 指が触れている間 <html> に付ける属性。styles/_globals.scss のセレクタと一致させる
const HOLD_ATTRIBUTE = 'data-or-touch-hold';

type Press = {
	tabId: string;
	x: number;
	y: number;
	fired: boolean;
};

type OnLongPress = ( tabId: string, x: number, y: number ) => void;

// タブのタッチの長押しを拾う。iOS は長押しで contextmenu を出さないので、右クリックの代わりの入口にする。
// onLongPress が無いときは何も拾わない
export function useTabLongPress( onLongPress: OnLongPress | undefined ) {

	// タイマー・window のリスナー（押している間は固定の closure）から常に最新を読むための ref
	const onLongPressRef = useRef( onLongPress );
	onLongPressRef.current = onLongPress;

	const pressRef = useRef<Press | null>( null );
	const cleanupRef = useRef<( () => void ) | null>( null );

	// 押している途中でアンマウントされたときのタイマーと window リスナーの掃除
	useEffect( () => {

		return () => {

			const cleanup = cleanupRef.current;

			if ( cleanup ) cleanup();

		};

	}, [] );

	const fire = ( press: Press ) => {

		press.fired = true;

		const callback = onLongPressRef.current;

		if ( callback ) callback( press.tabId, press.x, press.y );

	};

	const onPointerDown = ( tabId: string, e: React.PointerEvent ) => {

		const running = cleanupRef.current;

		if ( running ) running();

		pressRef.current = null;

		if ( ! onLongPressRef.current ) return;
		if ( e.pointerType !== 'touch' ) return;

		const press: Press = { tabId, x: e.clientX, y: e.clientY, fired: false };
		pressRef.current = press;

		// iOS はタブ自体が user-select: none でも、長押しで近くの選べる文字（パネルの中身）を選び始める。
		// 指が触れている間だけページ全体を選べなくして止める（スタイルは styles/_globals.scss の同じ属性のルール）
		document.documentElement.setAttribute( HOLD_ATTRIBUTE, '' );

		const timer = window.setTimeout( () => {

			window.removeEventListener( 'pointermove', onMove );
			fire( press );

		}, LONG_PRESS_MS );

		const onMove = ( ev: PointerEvent ) => {

			const distance = Math.hypot( ev.clientX - press.x, ev.clientY - press.y );

			if ( distance < MOVE_TOLERANCE ) return;

			release();

		};

		// 指が離れた・スクロールに取られたとき。長押しになる前なら、ただのタップ・スクロールとして扱う
		const release = () => {

			cleanup();

			if ( press.fired ) return;

			if ( pressRef.current === press ) pressRef.current = null;

		};

		const cleanup = () => {

			window.clearTimeout( timer );
			window.removeEventListener( 'pointermove', onMove );
			window.removeEventListener( 'pointerup', release );
			window.removeEventListener( 'pointercancel', release );
			document.documentElement.removeAttribute( HOLD_ATTRIBUTE );
			cleanupRef.current = null;

		};

		cleanupRef.current = cleanup;
		window.addEventListener( 'pointermove', onMove );
		window.addEventListener( 'pointerup', release );
		window.addEventListener( 'pointercancel', release );

	};

	// Android は長押しで contextmenu も出すので、長押しと二重に開かないようここで引き取る。
	// 引き取ったら true を返す（呼び出し側は右クリックとして扱わない）
	const takeContextMenu = ( e: React.MouseEvent ) => {

		const press = pressRef.current;

		if ( ! press ) return false;

		e.preventDefault();

		if ( press.fired ) return true;

		const running = cleanupRef.current;

		if ( running ) running();

		fire( press );

		return true;

	};

	// 長押しのあと指を離したときの click を引き取る。そのまま通すとメニューを開いたタブが選ばれてしまうため。
	// 引き取ったら true を返す
	const takeClick = () => {

		const press = pressRef.current;

		if ( ! press ) return false;
		if ( ! press.fired ) return false;

		pressRef.current = null;

		return true;

	};

	return { onPointerDown, takeContextMenu, takeClick };

}
