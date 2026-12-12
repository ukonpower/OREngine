import style from './index.module.scss';

// Toolbar の中で道具の組を区切る縦線
export const ToolSeparator = () => {

	return <div className={style.toolSeparator} role="separator" aria-orientation="vertical" />;

};
