import style from './index.module.scss';

import type { ReactNode } from 'react';

export type RadioListOption<T extends string> = {
	value: T;
	label: ReactNode;
	// 名前の下に出す説明
	description?: ReactNode;
};

type RadioListProps<T extends string> = {
	options: RadioListOption<T>[];
	value: T;
	onChange: ( value: T ) => void;
};

// 説明の付いた選択肢を縦に並べて 1 つを選ぶ。名前だけでは違いが伝わらない選択肢に使う（名前だけで足りるなら SegmentedControl）
export const RadioList = <T extends string>( props: RadioListProps<T> ) => {

	const itemElms: ReactNode[] = [];

	for ( const option of props.options ) {

		const checked = option.value === props.value;

		let descriptionElm: ReactNode = null;

		if ( option.description ) {

			descriptionElm = <span className={style.item_description}>{option.description}</span>;

		}

		itemElms.push(
			<button
				key={option.value}
				type="button"
				role="radio"
				aria-checked={checked}
				className={style.item}
				data-checked={checked}
				onClick={() => props.onChange( option.value )}
			>
				<span className={style.item_mark} />
				<span className={style.item_text}>
					<span className={style.item_label}>{option.label}</span>
					{descriptionElm}
				</span>
			</button>
		);

	}

	return <div className={style.radioList} role="radiogroup">{itemElms}</div>;

};
