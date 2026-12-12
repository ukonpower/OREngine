import style from './index.module.scss';

import type { ReactNode } from 'react';

type GroupLabelProps = {
	label: ReactNode;
	// 右端に添える小さな値（まとまりの合計など）
	end?: ReactNode;
};

// 開閉しない小見出し。名前・細い線・右端の値の1行で、Block を入れ子にせずに項目を束ねる
export const GroupLabel = ( props: GroupLabelProps ) => {

	let endElm = null;

	if ( props.end !== undefined && props.end !== null ) {

		endElm = <span className={style.end}>{props.end}</span>;

	}

	return <div className={style.groupLabel}>
		<span className={style.label}>{props.label}</span>
		<span className={style.line} />
		{endElm}
	</div>;

};
