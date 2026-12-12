// 秒を `m:ss` の文字にする。fractionDigits に 1 を渡すと `m:ss.s` のように秒の小数を付ける。
// 桁より下は切り捨てる。0.1 × 3 が 0.30000000000000004 になるような小数の誤差で桁が繰り上がらないよう、わずかに足してから切り捨てる
export const formatTimecode = ( time: number, fractionDigits: number = 0 ): string => {

	const scale = Math.pow( 10, fractionDigits );
	const units = Math.floor( Math.max( 0, time ) * scale + 1e-6 );

	const totalSeconds = Math.floor( units / scale );
	const fraction = units - totalSeconds * scale;

	const minutes = Math.floor( totalSeconds / 60 );
	const seconds = totalSeconds % 60;

	let text = `${minutes}:${String( seconds ).padStart( 2, "0" )}`;

	if ( fractionDigits > 0 ) {

		text += `.${String( fraction ).padStart( fractionDigits, "0" )}`;

	}

	return text;

};
