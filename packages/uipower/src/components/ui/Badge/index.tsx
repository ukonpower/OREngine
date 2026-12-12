import style from './index.module.scss';

import type { ReactNode } from 'react';

// 札の色。neutral 以外は状態の色（危険・待ち・動作中・新着）
export type BadgeTone = 'neutral' | 'danger' | 'waiting' | 'running' | 'new';

export type BadgeProps = {
	tone?: BadgeTone;
	// 文字の左に置くアイコン。currentColor で tone の色になる
	icon?: ReactNode;
	children?: ReactNode;
};

// 一覧の行や見出しの横に添える小さな札。処理の結果や属性（言語コード・件数など）を見せる
export const Badge = ( props: BadgeProps ) => {

	const tone = props.tone ?? 'neutral';

	let iconElm = null;

	if ( props.icon ) {

		iconElm = <span className={style.icon}>{props.icon}</span>;

	}

	return <span className={style.badge} data-tone={tone}>
		{iconElm}
		{props.children}
	</span>;

};
