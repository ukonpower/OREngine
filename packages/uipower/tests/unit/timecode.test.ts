import { describe, expect, it } from 'vitest';

import { formatTimecode } from '../../src/lib/timecode';

describe( 'formatTimecode', () => {

	it( '秒を m:ss にする', () => {

		expect( formatTimecode( 0 ) ).toBe( '0:00' );
		expect( formatTimecode( 5 ) ).toBe( '0:05' );
		expect( formatTimecode( 75 ) ).toBe( '1:15' );
		expect( formatTimecode( 600 ) ).toBe( '10:00' );

	} );

	it( '桁より下は切り捨てる', () => {

		expect( formatTimecode( 59.9 ) ).toBe( '0:59' );

	} );

	it( 'fractionDigits に 1 を渡すと m:ss.s にする', () => {

		expect( formatTimecode( 1.5, 1 ) ).toBe( '0:01.5' );
		expect( formatTimecode( 61, 1 ) ).toBe( '1:01.0' );

	} );

	it( '小数の誤差で桁が下がらない', () => {

		// 0.1 * 3 = 0.30000000000000004、0.1 * 7 = 0.7000000000000001、0.29 * 100 は 28.999999999999996
		expect( formatTimecode( 0.1 * 3, 1 ) ).toBe( '0:00.3' );
		expect( formatTimecode( 0.1 * 7, 1 ) ).toBe( '0:00.7' );
		expect( formatTimecode( 0.29 * 100 ) ).toBe( '0:29' );

	} );

	it( '負の時刻は 0 として扱う', () => {

		expect( formatTimecode( - 3 ) ).toBe( '0:00' );

	} );

} );
