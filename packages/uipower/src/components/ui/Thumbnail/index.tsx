import style from './index.module.scss';

export type ThumbnailProps = {
	// 見本の画像。省略すると、絵が無いことを示す市松模様を出す
	src?: string;
	caption?: string;
	// キャプションの行の右端に置く札（Badge など）
	badge?: React.ReactNode;
	// キャプションの下の2行目（札と補足など）。ThumbnailGrid に並べるときは、グリッドの detailRow も true にする
	detail?: React.ReactNode;
	selected?: boolean;
	// 選んだものの中の、操作の主対象（Blender のアクティブ）。selected と一緒に使い、地を一段明るくする
	active?: boolean;
	// 見本の枠に、画像の代わりに置く中身（アイコン・図形など）。渡すと src は使わない
	children?: React.ReactNode;
}

// 画像・テクスチャなどの1枚分の見た目。正方形の見本とキャプションの行を縦に並べ、選択中・アクティブの地と枠を持つ
export const Thumbnail = ( props: ThumbnailProps ) => {

	let badge: React.ReactNode = null;

	if ( props.badge !== undefined ) {

		badge = <span className={style.badge}>{props.badge}</span>;

	}

	let detail: React.ReactNode = null;

	if ( props.detail !== undefined ) {

		detail = <div className={style.detailRow}>{props.detail}</div>;

	}

	let preview: React.ReactNode = <div className={style.blank} />;

	if ( props.src !== undefined ) {

		// ブラウザの画像のドラッグを止め、ThumbnailGrid の並べ替えのドラッグと重ならないようにする
		preview = <img className={style.image} src={props.src} alt={props.caption ?? ''} draggable={false} />;

	}

	if ( props.children !== undefined ) {

		preview = <div className={style.custom}>{props.children}</div>;

	}

	// キャプションが無くても行は残し、並べたときに枚の高さをそろえる
	return <div className={style.thumbnail} data-selected={props.selected} data-active={props.active}>
		<div className={style.preview}>
			{preview}
		</div>
		<div className={style.captionRow}>
			<span className={style.caption} title={props.caption}>{props.caption}</span>
			{badge}
		</div>
		{detail}
	</div>;

};
