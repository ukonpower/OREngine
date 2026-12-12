import style from './index.module.scss';

import type { BadgeTone } from '../Badge';
import type { MouseEvent, ReactNode } from 'react';

// 札の描き方。fill は色を薄めた地、outline は枠だけ
export type ChipVariant = 'fill' | 'outline';

export type ChipProps = {
	// 色。Badge と同じ意味で使う
	tone?: BadgeTone;
	variant?: ChipVariant;
	// 取り消し線を引き、文字を無効の色にする（その項目が今は無いことを示す）
	struck?: boolean;
	// 枠で強調する（今選んでいる・表示している項目）
	active?: boolean;
	// 渡すとオン・オフを切り替える札になり、先頭に灯りを出す。オフの札は溝の色に沈める
	pressed?: boolean;
	onClick?: ( event: MouseEvent<HTMLButtonElement> ) => void;
	onContextMenu?: ( event: MouseEvent<HTMLSpanElement> ) => void;
	// 渡すと右端に × を出し、押したときに呼ぶ
	onRemove?: () => void;
	// × のボタンの説明（title と読み上げに使う）
	removeTitle?: string;
	children?: ReactNode;
};

// 押せる小さな札。状態を色・取り消し線・枠で見せる。読むだけの札は Badge を使う
export const Chip = ( props: ChipProps ) => {

	const tone = props.tone ?? 'neutral';
	const variant = props.variant ?? 'fill';

	let lampElm = null;

	if ( props.pressed !== undefined ) {

		lampElm = <span className={style.lamp} />;

	}

	// 押せないときは button にせず、フォーカスが止まらないようにする
	let labelElm = <span className={style.label}>{lampElm}{props.children}</span>;

	if ( props.onClick ) {

		labelElm = <button type="button" className={style.label} aria-pressed={props.pressed} onClick={props.onClick}>{lampElm}{props.children}</button>;

	}

	let removeElm = null;

	if ( props.onRemove ) {

		removeElm = <button type="button" className={style.remove} title={props.removeTitle} aria-label={props.removeTitle} onClick={props.onRemove}>×</button>;

	}

	return <span className={style.chip} data-tone={tone} data-variant={variant} data-struck={props.struck} data-active={props.active} data-pressed={props.pressed} onContextMenu={props.onContextMenu}>
		{labelElm}
		{removeElm}
	</span>;

};
