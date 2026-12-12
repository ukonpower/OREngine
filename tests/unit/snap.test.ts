import { describe, expect, it } from 'vitest';

import { findSnapTarget } from '../../src/lib/snap';

describe( 'findSnapTarget', () => {

	it( '閾値以内の候補のうち最も近いものを返す', () => {

		// 1 単位 = 100px。1.03 は 1.0 から 3px、1.1 から 7px
		expect( findSnapTarget( 1.03, [ 1.1, 1.0, 5 ], 100, 6 ) ).toBe( 1.0 );

	} );

	it( '閾値ちょうどの距離なら吸い付く', () => {

		// 0.5 × 12 = 6px。小数の誤差が出ない値で比べる
		expect( findSnapTarget( 1.5, [ 1 ], 12, 6 ) ).toBe( 1 );

	} );

	it( '閾値より遠い候補しか無ければ undefined を返す', () => {

		expect( findSnapTarget( 1.07, [ 1.0 ], 100, 6 ) ).toBeUndefined();

	} );

	it( '拡大率（pxPerUnit）が大きいほど、同じ値の差でも吸い付きにくくなる', () => {

		expect( findSnapTarget( 1.03, [ 1.0 ], 100, 6 ) ).toBe( 1.0 );
		expect( findSnapTarget( 1.03, [ 1.0 ], 1000, 6 ) ).toBeUndefined();

	} );

	it( '候補が空なら undefined を返す', () => {

		expect( findSnapTarget( 1, [], 100, 6 ) ).toBeUndefined();

	} );

} );
