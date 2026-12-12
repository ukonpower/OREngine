import style from './index.module.scss';

// 見出しと中身を並べる行。hint を渡すと中身の下に補足の 1 行を出す
export const Label: React.FC<{
	title?: React.ReactNode,
	vertical?: boolean,
	children?: React.ReactNode,
	labelAlign?: "left" | "right",
	// 中身の下に出す補足の文
	hint?: React.ReactNode
}> = ( props ) => {

	let hintElm = null;

	if ( props.hint !== undefined && props.hint !== null ) {

		hintElm = <div className={style.hint}>{props.hint}</div>;

	}

	return (
		<div className={style.container} data-vertical={props.vertical} data-hint={hintElm !== null}>
			<div className={style.label} style={{ textAlign: props.labelAlign || "left" }}>{props.title}</div>
			<div className={style.item}>
				{props.children}
				{hintElm}
			</div>
		</div>
	);

};
