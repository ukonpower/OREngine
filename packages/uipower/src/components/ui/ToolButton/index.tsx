import style from './index.module.scss';

export type ToolButtonProps = {
	icon: React.ReactNode;
	label?: string;
	title?: string;
	disabled?: boolean;
	// 選んでいる道具の見た目にする（ToolGroup が使う）
	active?: boolean;
	onClick: ( event: React.MouseEvent<HTMLButtonElement, MouseEvent> ) => void;
};

// Toolbar に置く、押すだけの道具のボタン。label が無いときは一辺 --or-tool-height の正方形になる
export const ToolButton = ( props: ToolButtonProps ) => {

	let label: React.ReactNode = null;
	if ( props.label !== undefined ) {

		label = <span className={style.label}>{props.label}</span>;

	}

	return <button
		type="button"
		className={style.toolButton}
		data-labeled={props.label !== undefined}
		data-active={props.active}
		aria-pressed={props.active}
		title={props.title}
		disabled={props.disabled}
		onClick={props.onClick}
	>
		<span className={style.icon}>{props.icon}</span>
		{label}
	</button>;

};
