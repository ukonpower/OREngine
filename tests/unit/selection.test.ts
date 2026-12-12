import { describe, expect, it } from 'vitest';

import { nextSelection, selectionModifiersOf } from '../../src/lib/selection';

import type { Selection, SelectionModifiers } from '../../src/lib/selection';

const ORDER = [ 'a', 'b', 'c', 'd', 'e' ];

const NONE: SelectionModifiers = { toggle: false, range: false };
const TOGGLE: SelectionModifiers = { toggle: true, range: false };
const RANGE: SelectionModifiers = { toggle: false, range: true };

const selection = ( ids: string[], activeId: string | undefined ): Selection => {

	return { selectedIds: new Set( ids ), activeId };

};

// Set は順序を問わず比べたいので、並べ替えた配列にする
const idsOf = ( result: Selection ) => {

	const ids = Array.from( result.selectedIds );

	ids.sort();

	return ids;

};

describe( 'nextSelection', () => {

	it( '修飾キーなしのクリックは押したものだけを選び、アクティブにする', () => {

		const result = nextSelection( ORDER, selection( [ 'a', 'b' ], 'a' ), 'd', NONE );

		expect( idsOf( result ) ).toEqual( [ 'd' ] );
		expect( result.activeId ).toBe( 'd' );

	} );

	it( 'Ctrl / Cmd で選んでいないものを足し、アクティブにする', () => {

		const result = nextSelection( ORDER, selection( [ 'a' ], 'a' ), 'c', TOGGLE );

		expect( idsOf( result ) ).toEqual( [ 'a', 'c' ] );
		expect( result.activeId ).toBe( 'c' );

	} );

	it( 'Ctrl / Cmd で選んでいるものを外す。外したのがアクティブならアクティブも外す', () => {

		const result = nextSelection( ORDER, selection( [ 'a', 'c' ], 'c' ), 'c', TOGGLE );

		expect( idsOf( result ) ).toEqual( [ 'a' ] );
		expect( result.activeId ).toBeUndefined();

	} );

	it( 'Ctrl / Cmd でアクティブでないものを外したときはアクティブを残す', () => {

		const result = nextSelection( ORDER, selection( [ 'a', 'c' ], 'c' ), 'a', TOGGLE );

		expect( idsOf( result ) ).toEqual( [ 'c' ] );
		expect( result.activeId ).toBe( 'c' );

	} );

	it( 'Shift でアクティブから押したところまでを選び、アクティブは起点のまま残す', () => {

		const result = nextSelection( ORDER, selection( [ 'b' ], 'b' ), 'd', RANGE );

		expect( idsOf( result ) ).toEqual( [ 'b', 'c', 'd' ] );
		expect( result.activeId ).toBe( 'b' );

	} );

	it( 'Shift で起点より前を押しても範囲を選ぶ', () => {

		const result = nextSelection( ORDER, selection( [ 'd' ], 'd' ), 'a', RANGE );

		expect( idsOf( result ) ).toEqual( [ 'a', 'b', 'c', 'd' ] );

	} );

	it( 'アクティブが無いときの Shift は修飾キーなしのクリックと同じ', () => {

		const result = nextSelection( ORDER, selection( [], undefined ), 'c', RANGE );

		expect( idsOf( result ) ).toEqual( [ 'c' ] );
		expect( result.activeId ).toBe( 'c' );

	} );

	it( 'アクティブが並びに無い（畳まれて見えない）ときの Shift は修飾キーなしのクリックと同じ', () => {

		const result = nextSelection( ORDER, selection( [ 'x' ], 'x' ), 'c', RANGE );

		expect( idsOf( result ) ).toEqual( [ 'c' ] );
		expect( result.activeId ).toBe( 'c' );

	} );

} );

describe( 'selectionModifiersOf', () => {

	it( 'Ctrl と Cmd はどちらも足し引き、Shift は範囲にする', () => {

		expect( selectionModifiersOf( { ctrlKey: true, metaKey: false, shiftKey: false } ) ).toEqual( { toggle: true, range: false } );
		expect( selectionModifiersOf( { ctrlKey: false, metaKey: true, shiftKey: false } ) ).toEqual( { toggle: true, range: false } );
		expect( selectionModifiersOf( { ctrlKey: false, metaKey: false, shiftKey: true } ) ).toEqual( { toggle: false, range: true } );

	} );

} );
