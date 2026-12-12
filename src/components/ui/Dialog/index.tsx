import { Button } from '../Button';
import { Modal } from '../Modal';

import style from './index.module.scss';

import type { ButtonVariant } from '../Button';
import type { ReactNode } from 'react';

// 題の色。danger は失敗の知らせに使う
export type DialogTone = 'default' | 'danger';

// 下に並べるボタンの1つ
export type DialogAction = {
	label: string;
	onClick: () => void;
	variant?: ButtonVariant;
	disabled?: boolean;
};

export type DialogProps = {
	title: string;
	tone?: DialogTone;
	// 題の右に添える短い文字（進み具合の「n / 全体」など）
	status?: ReactNode;
	// 本文
	children?: ReactNode;
	// 本文の下の囲みの欄（一緒に変わるもの・残るものなど、決める前に読んでほしいこと）
	detail?: ReactNode;
	// 下に右寄せで並べるボタン。主の操作を末尾に置く
	actions?: DialogAction[];
	// 窓の幅(px)
	width?: number;
	// 背面を押したときに呼ぶ。省略すると背面を押しても何もしない（処理中など、閉じさせたくないとき）
	onClose?: () => void;
};

// 確認・処理中・完了・失敗を知らせる決まった形の窓。題・本文・囲みの欄・ボタンを縦に並べる
export const Dialog = ( props: DialogProps ) => {

	const tone = props.tone ?? 'default';

	const onClose = () => {

		if ( props.onClose ) props.onClose();

	};

	let statusElm = null;

	if ( props.status !== undefined ) {

		statusElm = <span className={style.status}>{props.status}</span>;

	}

	let bodyElm = null;

	if ( props.children !== undefined ) {

		bodyElm = <div className={style.body}>{props.children}</div>;

	}

	let detailElm = null;

	if ( props.detail !== undefined ) {

		detailElm = <div className={style.detail}>{props.detail}</div>;

	}

	const actions = props.actions ?? [];
	const buttonElms: ReactNode[] = [];

	for ( let index = 0; index < actions.length; index ++ ) {

		const action = actions[ index ];

		buttonElms.push( <Button key={index} variant={action.variant} disabled={action.disabled} onClick={action.onClick}>{action.label}</Button> );

	}

	let footer: ReactNode = undefined;

	if ( buttonElms.length > 0 ) {

		footer = buttonElms;

	}

	return <Modal width={props.width} footer={footer} onClose={onClose}>
		<div className={style.dialog}>
			<div className={style.head}>
				<span className={style.title} data-tone={tone}>{props.title}</span>
				{statusElm}
			</div>
			{bodyElm}
			{detailElm}
		</div>
	</Modal>;

};
