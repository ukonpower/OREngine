import { describe, expect, it } from 'vitest';

import { moveListItems } from '../../src/lib/listMove';

const items = [ { id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' } ];

const idsOf = ( list: { id: string }[] ) => {

	return list.map( ( item ) => item.id );

};

describe( 'moveListItems', () => {

	it( '1つを後ろへ動かす', () => {

		const moved = moveListItems( items, { ids: [ 'a' ], index: 3 } );

		expect( idsOf( moved ) ).toEqual( [ 'b', 'c', 'a', 'd', 'e' ] );

	} );

	it( '1つを前へ動かす', () => {

		const moved = moveListItems( items, { ids: [ 'd' ], index: 1 } );

		expect( idsOf( moved ) ).toEqual( [ 'a', 'd', 'b', 'c', 'e' ] );

	} );

	it( '末尾へ動かす', () => {

		const moved = moveListItems( items, { ids: [ 'b' ], index: 5 } );

		expect( idsOf( moved ) ).toEqual( [ 'a', 'c', 'd', 'e', 'b' ] );

	} );

	it( '離れた複数を、元の並びのまままとめて動かす', () => {

		const moved = moveListItems( items, { ids: [ 'e', 'a', 'c' ], index: 2 } );

		expect( idsOf( moved ) ).toEqual( [ 'b', 'a', 'c', 'e', 'd' ] );

	} );

	it( '自分の位置へ落としたら並びは変わらない', () => {

		expect( idsOf( moveListItems( items, { ids: [ 'c' ], index: 2 } ) ) ).toEqual( [ 'a', 'b', 'c', 'd', 'e' ] );
		expect( idsOf( moveListItems( items, { ids: [ 'c' ], index: 3 } ) ) ).toEqual( [ 'a', 'b', 'c', 'd', 'e' ] );

	} );

	it( '元の配列は書き換えない', () => {

		moveListItems( items, { ids: [ 'a' ], index: 5 } );

		expect( idsOf( items ) ).toEqual( [ 'a', 'b', 'c', 'd', 'e' ] );

	} );

} );
