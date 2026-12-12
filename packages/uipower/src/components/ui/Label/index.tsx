import style from './index.module.scss';

// 見出しと中身を並べる行。hint を渡すと中身の下に補足の 1 行を出す
export const Label: React.FC<{
	title?: React.ReactNode,
	vertical?: boolean,
	// 見出しを右寄せの列にして値と隣り合わせる（Blender のプロパティと同じ並び）。目が左右に往復しないので、値の多いパネルで使う
	split?: boolean,
	children?: React.ReactNode,
	labelAlign?: "left" | "right",
	// 中身の下に出す補足の文
	hint?: React.ReactNode
	// 行の右端の細い列に置く印（既定値へ戻すボタン・キーフレームの状態など）。null を渡すと列の幅だけ取って値の幅をそろえる
	decorator?: React.ReactNode
}> = ( props ) => {

	let hintElm = null;

	if ( props.hint !== undefined && props.hint !== null ) {

		hintElm = <div className={style.hint}>{props.hint}</div>;

	}

	let decoratorElm = null;

	if ( props.decorator !== undefined ) {

		decoratorElm = <div className={style.decorator}>{props.decorator}</div>;

	}

	let labelAlign = props.labelAlign;

	if ( labelAlign === undefined && props.split ) {

		labelAlign = "right";

	}

	return (
		<div className={style.container} data-vertical={props.vertical} data-split={props.split} data-hint={hintElm !== null}>
			<div className={style.label} style={{ textAlign: labelAlign || "left" }}>{props.title}</div>
			<div className={style.item}>
				{props.children}
				{hintElm}
			</div>
			{decoratorElm}
		</div>
	);

};
