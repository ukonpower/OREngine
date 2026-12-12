import style from './index.module.scss';

import type { ReactNode } from 'react';

// 伝える内容の種類。danger は読み込めなかったなどの失敗
export type EmptyStateTone = 'default' | 'danger';

export type EmptyStateProps = {
	title: string;
	// 題の下の補足（次にすること・エラーの内容）
	description?: ReactNode;
	// 補足の下に置く操作（Button など）
	action?: ReactNode;
	tone?: EmptyStateTone;
	// 破線の枠で囲み、中身が入る場所であることを示す
	frame?: boolean;
};

// 一覧や欄に中身が無いとき、その場所に出す表示。親の幅と高さいっぱいの中央に置く
export const EmptyState = ( props: EmptyStateProps ) => {

	const tone = props.tone ?? 'default';

	let role: 'alert' | undefined = undefined;

	if ( tone === 'danger' ) {

		role = 'alert';

	}

	let descriptionElm = null;

	if ( props.description !== undefined ) {

		descriptionElm = <div className={style.description}>{props.description}</div>;

	}

	let actionElm = null;

	if ( props.action !== undefined ) {

		actionElm = <div className={style.action}>{props.action}</div>;

	}

	return <div className={style.emptyState} data-tone={tone} data-frame={props.frame} role={role}>
		<div className={style.title}>{props.title}</div>
		{descriptionElm}
		{actionElm}
	</div>;

};
