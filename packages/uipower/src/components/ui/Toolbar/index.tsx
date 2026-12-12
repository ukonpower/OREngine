import style from './index.module.scss';

type ToolbarProps = {
	children?: React.ReactNode;
};

// 道具（ToolButton・ToolGroup・ToolSeparator）を横に並べる列。パネルのタブの列の右端（panels[].header）に置く
export const Toolbar = ( props: ToolbarProps ) => {

	return <div className={style.toolbar} role="toolbar">
		{props.children}
	</div>;

};
