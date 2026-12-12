import React, { useCallback } from "react";

import { ArrowIcon } from "../ArrowIcon";
import { InputBoolean } from "../InputCheckBox";

import style from './index.module.scss';

type BlockProps = {
	label: React.ReactNode;
	children?: React.ReactNode;
	accordion?: boolean;
	noMargin?: boolean
	defaultClose?: boolean
	bg?: boolean | string
	noIndent?: boolean
	// 開閉を使う側が持つ。渡すと defaultClose と中の状態は使わない
	open?: boolean
	onOpenChange?: ( open: boolean ) => void
	// 渡すと見出しの名前の前にチェックを出す（Blender の Bloom などと同じ）。false の間は中身を薄くする
	enabled?: boolean
	onEnabledChange?: ( enabled: boolean ) => void
	// 閉じているときだけ見出しの右に出す要約
	summary?: React.ReactNode
	// 見出しの右端に出す小さな値。開閉に関係なく出す
	end?: React.ReactNode
};

export const Block = ( props: BlockProps ) => {

	const [ localOpen, setLocalOpen ] = React.useState( ! props.defaultClose );

	const open = props.open ?? localOpen;

	// 中身が無いアコーディオンは開いても何も出ないので、矢印の場所だけ残して開閉させない
	const hasContent = React.Children.toArray( props.children ).length > 0;
	const toggleable = props.accordion === true && hasContent;

	const { onOpenChange } = props;

	// 見出しのクリックでアコーディオンを開閉する
	const onClick = useCallback( ( e: React.MouseEvent<HTMLDivElement> ) => {

		if ( ! toggleable ) return;

		// ラベル内の操作要素のクリックでは開閉しない
		const interactive = ( e.target as HTMLElement ).closest( 'button, input, select, textarea, a, label' );

		if ( interactive && e.currentTarget.contains( interactive ) ) return;

		setLocalOpen( ! open );

		if ( onOpenChange ) onOpenChange( ! open );

	}, [ open, toggleable, onOpenChange ] );

	const bgCol = props.bg && typeof props.bg === 'string' && props.bg || undefined;

	let checkElm = null;

	if ( props.enabled !== undefined ) {

		checkElm = <div className={style.head_check}><InputBoolean checked={props.enabled} onChange={props.onEnabledChange} /></div>;

	}

	let summaryElm = null;

	if ( ! open && props.summary !== undefined && props.summary !== null && props.summary !== '' ) {

		summaryElm = <span className={style.head_summary}>{props.summary}</span>;

	}

	let endElm = null;

	if ( props.end !== undefined && props.end !== null ) {

		endElm = <span className={style.head_end}>{props.end}</span>;

	}

	let arrowElm = null;

	if ( props.accordion ) {

		arrowElm = <div className={style.head_icon} data-hidden={! hasContent}><ArrowIcon open={open}/></div>;

	}

	let contentElm = null;

	if ( open && hasContent ) {

		contentElm = <div className={style.content} data-open={open} data-no_indent={props.noIndent} data-enabled={props.enabled}>
			{props.children}
		</div>;

	}

	return <div className={style.block} data-bg={props.bg !== undefined} data-nomargin={props.noMargin} data-no_indent={props.noIndent} style={{ backgroundColor: bgCol }}>
		<div className={style.head} data-accordion={toggleable} data-open={open} data-enabled={props.enabled} onClick={onClick}>
			{arrowElm}
			{checkElm}
			{props.label && <span className={style.head_text}>{props.label}</span>}
			{summaryElm}
			{endElm}
		</div>
		{contentElm}
	</div>;

};
