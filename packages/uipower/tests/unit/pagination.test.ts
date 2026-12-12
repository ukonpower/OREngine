import { describe, expect, it } from 'vitest';

import { clampPage, pageCountOf, pageRangeLabelOf, pageRangeOf, pageSlotsOf } from '../../src/lib/pagination';

describe( 'pageCountOf', () => {

	it( '件数を1ページの件数で割って切り上げる', () => {

		expect( pageCountOf( 186, 48 ) ).toBe( 4 );
		expect( pageCountOf( 96, 48 ) ).toBe( 2 );

	} );

	it( '0件でも1ページにする', () => {

		expect( pageCountOf( 0, 48 ) ).toBe( 1 );

	} );

	it( '1ページの件数が0以下なら1ページにする', () => {

		expect( pageCountOf( 10, 0 ) ).toBe( 1 );

	} );

} );

describe( 'clampPage', () => {

	it( '1からページの数までに収める', () => {

		expect( clampPage( 0, 4 ) ).toBe( 1 );
		expect( clampPage( 3, 4 ) ).toBe( 3 );
		expect( clampPage( 9, 4 ) ).toBe( 4 );

	} );

} );

describe( 'pageRangeOf', () => {

	it( 'ページに入る項目の最初と最後の番号（1始まり）を返す', () => {

		expect( pageRangeOf( 1, 48, 186 ) ).toEqual( { first: 1, last: 48 } );
		expect( pageRangeOf( 2, 48, 186 ) ).toEqual( { first: 49, last: 96 } );

	} );

	it( '最後のページは件数で止める', () => {

		expect( pageRangeOf( 4, 48, 186 ) ).toEqual( { first: 145, last: 186 } );

	} );

	it( '0件のときは 0 から 0 にする', () => {

		expect( pageRangeOf( 1, 48, 0 ) ).toEqual( { first: 0, last: 0 } );

	} );

} );

describe( 'pageRangeLabelOf', () => {

	it( '番号を全体の件数の桁にそろえる', () => {

		expect( pageRangeLabelOf( { first: 1, last: 48 }, 186 ) ).toBe( '001–048 / 186' );
		expect( pageRangeLabelOf( { first: 5, last: 8 }, 8 ) ).toBe( '5–8 / 8' );

	} );

	it( '0件のときは件数だけにする', () => {

		expect( pageRangeLabelOf( { first: 0, last: 0 }, 0 ) ).toBe( '0' );

	} );

} );

describe( 'pageSlotsOf', () => {

	it( '7ページまでは全部の番号を並べる', () => {

		expect( pageSlotsOf( 1, 4 ) ).toEqual( [ 1, 2, 3, 4 ] );
		expect( pageSlotsOf( 3, 7 ) ).toEqual( [ 1, 2, 3, 4, 5, 6, 7 ] );

	} );

	it( '先頭に近いときは後ろだけを省く', () => {

		expect( pageSlotsOf( 1, 20 ) ).toEqual( [ 1, 2, 3, 4, 5, 'gap', 20 ] );
		expect( pageSlotsOf( 4, 20 ) ).toEqual( [ 1, 2, 3, 4, 5, 'gap', 20 ] );

	} );

	it( '末尾に近いときは前だけを省く', () => {

		expect( pageSlotsOf( 20, 20 ) ).toEqual( [ 1, 'gap', 16, 17, 18, 19, 20 ] );
		expect( pageSlotsOf( 17, 20 ) ).toEqual( [ 1, 'gap', 16, 17, 18, 19, 20 ] );

	} );

	it( '中ほどでは前後を省き、今のページの両隣を残す', () => {

		expect( pageSlotsOf( 10, 20 ) ).toEqual( [ 1, 'gap', 9, 10, 11, 'gap', 20 ] );
		expect( pageSlotsOf( 5, 20 ) ).toEqual( [ 1, 'gap', 4, 5, 6, 'gap', 20 ] );

	} );

} );
