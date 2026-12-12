import { GripIcon } from '../GripIcon';

import style from './index.module.scss';

export type ListItemProps = {
	selected?: boolean;
	// 選んだものの中の、操作の主対象（Blender のアクティブ）。selected と一緒に使い、背景を一段明るくする
	active?: boolean;
	className?: string;
	style?: React.CSSProperties;
	children?: React.ReactNode;
	// 2行目。children の下に小さく添える
	description?: React.ReactNode;
	// 右端の欄。縮めずに置く
	end?: React.ReactNode;
	// 渡したときだけ左端に並べ替えのつまみを出す。つまみは押したことを知らせるだけで、並べ替えの処理は使う側が持つ
	onDragHandlePointerDown?: ( event: React.PointerEvent<HTMLElement> ) => void;
	onClick?: ( event: React.MouseEvent<HTMLDivElement> ) => void;
	onDoubleClick?: ( event: React.MouseEvent<HTMLDivElement> ) => void;
	onContextMenu?: ( event: React.MouseEvent<HTMLDivElement> ) => void;
}

// つまみを押しても行を押したことにしない
const stopClick = ( event: React.MouseEvent ) => {

	event.stopPropagation();

};

// 一覧の1行。行の高さと hover / 選択中・アクティブの背景を持つ。
// description・end・つまみのどれも無ければ children をそのまま並べ、中身の並べ方は利用側が決める
export const ListItem = ( props: ListItemProps ) => {

	let className = style.listItem;

	if ( props.className ) {

		className = `${style.listItem} ${props.className}`;

	}

	const hasDescription = props.description !== undefined && props.description !== null;
	const hasEnd = props.end !== undefined && props.end !== null;
	const hasHandle = props.onDragHandlePointerDown !== undefined;

	let content = props.children;

	// つまみ・本文（children と description を縦に積む）・end の順に並べる
	if ( hasDescription || hasEnd || hasHandle ) {

		let handleElm = null;

		if ( hasHandle ) {

			handleElm = <div className={style.handle} onPointerDown={props.onDragHandlePointerDown} onClick={stopClick}>
				<GripIcon size={12} />
			</div>;

		}

		let descriptionElm = null;

		if ( hasDescription ) {

			descriptionElm = <div className={style.description}>{props.description}</div>;

		}

		let endElm = null;

		if ( hasEnd ) {

			endElm = <div className={style.end}>{props.end}</div>;

		}

		content = <>
			{handleElm}
			<div className={style.body}>
				<div className={style.main}>{props.children}</div>
				{descriptionElm}
			</div>
			{endElm}
		</>;

	}

	// 2行目が無い行には属性を付けず、今までと同じ DOM にする
	let descriptionFlag: true | undefined = undefined;

	if ( hasDescription ) {

		descriptionFlag = true;

	}

	return <div
		className={className}
		style={props.style}
		data-selected={props.selected}
		data-active={props.active}
		data-has-description={descriptionFlag}
		onClick={props.onClick}
		onDoubleClick={props.onDoubleClick}
		onContextMenu={props.onContextMenu}
	>{content}</div>;

};
