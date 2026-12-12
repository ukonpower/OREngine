import style from './index.module.scss';

export type SkeletonProps = {
	// 幅。数値は px。省略すると親の幅いっぱい
	width?: number | string;
	// 高さ。数値は px
	height?: number | string;
	// 縦横比（幅 ÷ 高さ）。高さの代わりに渡す
	aspectRatio?: number;
};

// 読み込み中に、中身と同じ形で置く灰色の枠。動かさないのは、数を並べても目がうるさくならないようにするため
export const Skeleton = ( props: SkeletonProps ) => {

	const boxStyle: React.CSSProperties = {
		width: props.width,
		height: props.height,
		aspectRatio: props.aspectRatio,
	};

	return <div className={style.skeleton} style={boxStyle} aria-hidden="true" />;

};
