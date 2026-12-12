import { describe, expect, it } from 'vitest';

import { markerAt, ratioToTime, timeToRatio } from '../../src/lib/scrubber';

describe( 'timeToRatio', () => {

	it( '時刻を全体の長さに対する位置にする', () => {

		expect( timeToRatio( 15, 60 ) ).toBe( 0.25 );

	} );

	it( '0 から 1 の外へは出さない', () => {

		expect( timeToRatio( - 5, 60 ) ).toBe( 0 );
		expect( timeToRatio( 90, 60 ) ).toBe( 1 );

	} );

	it( '全体の長さが 0 なら 0 を返す', () => {

		expect( timeToRatio( 10, 0 ) ).toBe( 0 );

	} );

} );

describe( 'ratioToTime', () => {

	it( '位置を時刻にする', () => {

		expect( ratioToTime( 0.5, 60 ) ).toBe( 30 );

	} );

	it( '0 から全体の長さの外へは出さない', () => {

		expect( ratioToTime( - 0.2, 60 ) ).toBe( 0 );
		expect( ratioToTime( 1.5, 60 ) ).toBe( 60 );

	} );

} );

describe( 'markerAt', () => {

	const markers = [
		{ time: 30, label: 'B' },
		{ time: 10, label: 'A' },
		{ time: 50, label: 'C' },
	];

	it( 'その時刻より前で最も近い区切りを返す（並び順によらない）', () => {

		expect( markerAt( markers, 20 )?.label ).toBe( 'A' );
		expect( markerAt( markers, 45 )?.label ).toBe( 'B' );
		expect( markerAt( markers, 59 )?.label ).toBe( 'C' );

	} );

	it( '区切りちょうどの時刻はその区切りの区間に入る', () => {

		expect( markerAt( markers, 30 )?.label ).toBe( 'B' );

	} );

	it( '最初の区切りより前なら undefined を返す', () => {

		expect( markerAt( markers, 5 ) ).toBeUndefined();

	} );

	it( '区切りが無ければ undefined を返す', () => {

		expect( markerAt( [], 5 ) ).toBeUndefined();

	} );

} );
