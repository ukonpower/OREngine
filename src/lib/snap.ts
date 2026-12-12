// 吸い付き先を探す。候補のうち、画面上の距離が thresholdPx 以内で最も近い位置を返し、無ければ undefined を返す。
// 値の単位（秒など）と画面の px の比を pxPerUnit で受け、拡大率によらず画面上で同じ距離で吸い付くようにする
export const findSnapTarget = ( value: number, candidates: readonly number[], pxPerUnit: number, thresholdPx: number ): number | undefined => {

	let nearest: number | undefined = undefined;
	let nearestDistancePx = thresholdPx;

	for ( const candidate of candidates ) {

		const distancePx = Math.abs( candidate - value ) * pxPerUnit;

		if ( distancePx > nearestDistancePx ) continue;

		nearest = candidate;
		nearestDistancePx = distancePx;

	}

	return nearest;

};
