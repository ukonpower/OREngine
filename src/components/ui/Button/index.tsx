import style from './index.module.scss';

// ボタンの種類。primary は決める操作、danger は消すなど取り消しにくい操作の入口、
// dangerSolid は確認の窓の中でその操作を確定するボタンに使う
export type ButtonVariant = 'default' | 'primary' | 'danger' | 'dangerSolid';

export type ButtonProps = {
	onClick?: ( event: React.MouseEvent<HTMLButtonElement, MouseEvent> ) => void;
	children?: React.ReactNode;
	type?: "button" | "submit";
	disabled?: boolean;
	// ボタンの種類。既定は 'default'
	variant?: ButtonVariant;
	// トグル・選択肢の中で選ばれている見た目にする（variant が default のときだけ効く）
	active?: boolean;
	// アイコンだけを入れる正方形のボタンにする
	square?: boolean;
	title?: string;
}

export const Button = ( props: ButtonProps ) => {

	const variant = props.variant ?? 'default';

	return <button className={style.button} data-variant={variant} data-active={props.active} data-square={props.square} title={props.title} onClick={( event ) => {

		if ( props.onClick ) {

			props.onClick( event );

		}

		event.preventDefault();

	}} type={props.type || "button"} disabled={props.disabled} >{
			props.children
		}</button>;

};
