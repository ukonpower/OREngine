// Scrubber の計算（時刻とバーの上の位置の変換・その時刻の区間）。時刻の単位は秒

// 区切り。区切りから次の区切りまでを、その label の区間とする
export type ScrubberMarker = {
	time: number;
	label: string;
};

const clamp = ( value: number, min: number, max: number ) => {

	return Math.min( max, Math.max( min, value ) );

};

// 時刻を、バーの左端を 0・右端を 1 とした位置にする
export const timeToRatio = ( time: number, duration: number ): number => {

	if ( duration <= 0 ) return 0;

	return clamp( time / duration, 0, 1 );

};

// バーの左端を 0・右端を 1 とした位置を、0 から duration までの時刻にする
export const ratioToTime = ( ratio: number, duration: number ): number => {

	return clamp( ratio, 0, 1 ) * Math.max( 0, duration );

};

// その時刻を含む区間の区切り。最初の区切りより前なら undefined。区切りは時刻の順に並んでいなくてよい
export const markerAt = ( markers: readonly ScrubberMarker[], time: number ): ScrubberMarker | undefined => {

	let found: ScrubberMarker | undefined = undefined;

	for ( const marker of markers ) {

		if ( marker.time > time ) continue;

		if ( found !== undefined && found.time > marker.time ) continue;

		found = marker;

	}

	return found;

};
