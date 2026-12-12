// パンくずの幅の計算に使う寸法(px)
export type BreadcrumbMeasure = {
	// 各項目の文字の幅（先頭から順）
	itemWidths: number[];
	// 区切り1つ分の幅。前後の間隔を含める
	separatorWidth: number;
	// 省いた階層をまとめる「…」の幅
	ellipsisWidth: number;
	// パンくずに使える幅
	availableWidth: number;
};

// パンくずの並べ方。省くのは先頭の次（番号 1）から hiddenCount 個
export type BreadcrumbCollapse = {
	hiddenCount: number;
	// 先頭・「…」・末尾だけでも入らないときに、末尾の項目を省略記号で縮める
	shrinkLast: boolean;
};

// 先頭の次から count 個を「…」にまとめたときの全体の幅
const measureTrail = ( measure: BreadcrumbMeasure, count: number ) => {

	const itemCount = measure.itemWidths.length;

	let width = 0;
	let elementCount = 0;

	for ( let i = 0; i < itemCount; i ++ ) {

		const hidden = i >= 1 && i <= count;

		if ( hidden ) continue;

		width += measure.itemWidths[ i ];
		elementCount ++;

	}

	if ( count > 0 ) {

		width += measure.ellipsisWidth;
		elementCount ++;

	}

	if ( elementCount > 1 ) {

		width += measure.separatorWidth * ( elementCount - 1 );

	}

	return width;

};

// 使える幅に収まるよう、先頭と末尾を残して間の階層を省く数を決める。末尾に近い階層ほど残す
export const collapseBreadcrumbs = ( measure: BreadcrumbMeasure ): BreadcrumbCollapse => {

	const itemCount = measure.itemWidths.length;

	if ( itemCount === 0 ) {

		return { hiddenCount: 0, shrinkLast: false };

	}

	// 先頭と末尾は省かないので、省ける数は項目数から 2 を引いた分まで
	const maxHidden = Math.max( itemCount - 2, 0 );

	for ( let count = 0; count <= maxHidden; count ++ ) {

		if ( measureTrail( measure, count ) <= measure.availableWidth ) {

			return { hiddenCount: count, shrinkLast: false };

		}

	}

	return { hiddenCount: maxHidden, shrinkLast: true };

};
