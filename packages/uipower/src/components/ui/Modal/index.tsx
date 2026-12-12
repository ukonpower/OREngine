import { useRef } from 'react';
import { createPortal } from 'react-dom';

import { useAnchoredPosition } from '../../../hooks/useAnchoredPosition';

import style from './index.module.scss';

import type { AnchorRect } from '../../../hooks/useAnchoredPosition';

export type ModalProps = {
	// 見出し行のタイトル。省略すると見出し行ごと出ない
	title?: string;
	// タイトルに添える補足（プロジェクト名など）
	note?: string;
	// 窓の幅(px)。省略すると中身なりの幅になる
	width?: number;
	// 窓を寄せる先（クリック位置など）。省略すると画面中央に出る
	anchor?: AnchorRect;
	footer?: React.ReactNode;
	children?: React.ReactNode;
	onClose: () => void;
}

// 背面を塞いで浮かせる窓。背面を押して離すと閉じる。
// パネルの中から開かれても body の直下へ描く。iOS の WebKit は -webkit-overflow-scrolling: touch の付いた
// スクロール要素（Panel の中身）を stacking context にするので、その中に描くと z-index が外のパネルに負けて隠れるため
export const Modal = ( props: ModalProps ) => {

	const anchored = useAnchoredPosition( props.anchor );

	// 背面で押して背面で離したときだけ閉じる。指を離した時点（pointerup）で開く呼び出し元（SP の InputNumber）では、
	// そのあとにブラウザが送る click が開いたばかりの背面に当たり、押していないのに閉じてしまうため
	const pressedOnOverlayRef = useRef( false );

	const onClickOverlay = () => {

		if ( pressedOnOverlayRef.current ) props.onClose();

		pressedOnOverlayRef.current = false;

	};

	return createPortal( <div className={style.modal} onPointerDownCapture={() => {

		pressedOnOverlayRef.current = false;

	}}>
		<div className={style.overlay} onPointerDown={() => {

			pressedOnOverlayRef.current = true;

		}} onClick={onClickOverlay} />
		<div ref={anchored.ref} className={style.window} style={{ ...anchored.style, width: props.width }}>
			{props.title && <div className={style.head}>
				<span className={style.head_title}>{props.title}</span>
				{props.note && <span className={style.head_note}>{props.note}</span>}
				<button type="button" className={style.head_close} onClick={props.onClose}>×</button>
			</div>}
			<div className={style.body}>{props.children}</div>
			{props.footer && <div className={style.footer}>{props.footer}</div>}
		</div>
	</div>, document.body );

};
