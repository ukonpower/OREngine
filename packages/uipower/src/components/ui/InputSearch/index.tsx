import { CrossIcon } from '../CrossIcon';
import { SearchIcon } from '../SearchIcon';

import style from './index.module.scss';

import type { KeyboardEvent } from 'react';

type InputSearchProps = {
	value: string;
	// 打つたびに呼ぶ（InputText と違い確定を待たない。一覧をその場で絞るため）
	onChange: ( value: string ) => void;
	placeholder?: string;
};

// 一覧を絞り込む検索欄。先頭に虫眼鏡、打っている間は右端に消すボタンを出し、Esc でも消す
export const InputSearch = ( props: InputSearchProps ) => {

	const onKeyDown = ( e: KeyboardEvent<HTMLInputElement> ) => {

		if ( e.key === 'Escape' && props.value !== '' ) {

			e.stopPropagation();
			props.onChange( '' );

		}

	};

	let clearElm = null;

	if ( props.value !== '' ) {

		clearElm = <button type="button" className={style.clear} title="Clear" aria-label="Clear" onClick={() => props.onChange( '' )}>
			<CrossIcon />
		</button>;

	}

	return <label className={style.inputSearch}>
		<span className={style.icon}><SearchIcon size={12} /></span>
		<input className={style.input} type="search" value={props.value} placeholder={props.placeholder} aria-label={props.placeholder}
			onChange={( e ) => props.onChange( e.target.value )}
			onKeyDown={onKeyDown}
		/>
		{clearElm}
	</label>;

};
