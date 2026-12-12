

import { useCallback, useEffect, useRef, useState } from 'react';

import { useMobileDevice } from '../../../../hooks/useMobileDevice';
import { useInputWindow } from '../../hooks/useInputWindow';

import style from './index.module.scss';

import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';

interface InputTextProps {
	value: string;
	onChange?: ( value: string ) => void;
	disabled?: boolean;
	readOnly?: boolean;
	// 入力欄の前に付く、変えられない文字。値（value）には含めない
	prefix?: string;
}

export const InputText = ( { onChange, value, ...props }: InputTextProps ) => {

	const { open } = useInputWindow();
	const isSP = useMobileDevice();

	const inputRef = useRef<HTMLInputElement>( null );

	const [ currentInput, setCurrentInput ] = useState( value );

	const submit = useCallback( () => {

		if ( onChange ) {

			onChange( currentInput );

		}

	}, [ currentInput, onChange ] );

	useEffect( () => {

		setCurrentInput( value );

	}, [ value ] );

	const onClickInput = useCallback( () => {

		if ( ! isSP || props.readOnly || props.disabled ) return;

		open( {
			type: "text",
			value: currentInput,
			onChange: ( v ) => {

				if ( onChange ) onChange( v as string );

			}
		} );

	}, [ isSP, currentInput, onChange, open, props.readOnly, props.disabled ] );

	let prefixElm: ReactNode = null;

	if ( props.prefix ) {

		// 押しても入力欄にフォーカスを移すだけにし、文字の選択は始めない
		const onPrefixPointerDown = ( e: ReactPointerEvent<HTMLSpanElement> ) => {

			e.preventDefault();
			inputRef.current?.focus();

		};

		prefixElm = <span className={style.prefix} data-disabled={props.disabled} onPointerDown={onPrefixPointerDown}>{props.prefix}</span>;

	}

	return <div className={style.inputText} data-prefix={prefixElm !== null} data-lo={props.readOnly}>
		{prefixElm}
		<input ref={inputRef} className={style.input} type="text" value={currentInput} placeholder={props.readOnly ? '-' : ''} disabled={props.disabled} readOnly={isSP || props.readOnly} data-lo={props.readOnly }
			onChange={( e ) => {

				setCurrentInput( e.target.value );

			}}
			onBlur={() => {

				submit();

			}}
			onClick={onClickInput}
			onKeyDown={( e ) => {

				if ( e.key === 'Enter' ) {

					e.currentTarget.blur();

				}

			}}
		/>
	</div>;


};
