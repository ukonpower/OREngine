import { describe, expect, it } from 'vitest';

import { canDropInto, isSelfOrDescendant, moveTreeNodes, treeDragIds, treeDropPosition, treeDropTarget, treeMoveOf, treeOrderIds, visibleTreeRows } from '../../src/lib/treeRows';

type Node = { id: string; children?: Node[] };

// a ─ a1
//   └ a2 ─ a2x
// b
// c ─ c1
const TREE: Node[] = [
	{ id: 'a', children: [ { id: 'a1' }, { id: 'a2', children: [ { id: 'a2x' } ] } ] },
	{ id: 'b' },
	{ id: 'c', children: [ { id: 'c1' } ] },
];

// 木を「id(子,子)」の文字列にして比べやすくする
const shapeOf = ( nodes: Node[] ): string => {

	const parts: string[] = [];

	for ( const node of nodes ) {

		if ( node.children === undefined || node.children.length === 0 ) {

			parts.push( node.id );
			continue;

		}

		parts.push( `${node.id}(${shapeOf( node.children )})` );

	}

	return parts.join( ',' );

};

const rowOf = ( openIds: string[], id: string ) => {

	const rows = visibleTreeRows( TREE, new Set( openIds ) );

	for ( const row of rows ) {

		if ( row.node.id === id ) return row;

	}

	throw new Error( `row ${id} is not visible` );

};

describe( 'visibleTreeRows', () => {

	it( '閉じている親の子は並べない', () => {

		const rows = visibleTreeRows( TREE, new Set() );
		const ids = rows.map( ( row ) => row.node.id );

		expect( ids ).toEqual( [ 'a', 'b', 'c' ] );

	} );

	it( '開いている親の子を、深さと親の中の位置つきで親の直後に並べる', () => {

		const rows = visibleTreeRows( TREE, new Set( [ 'a', 'a2' ] ) );
		const summary = rows.map( ( row ) => `${row.node.id}:${row.depth}:${row.parentId}:${row.index}` );

		expect( summary ).toEqual( [ 'a:0:null:0', 'a1:1:a:0', 'a2:1:a:1', 'a2x:2:a2:0', 'b:0:null:1', 'c:0:null:2' ] );

	} );

	it( '子を持つかと開いているかを持つ', () => {

		expect( rowOf( [ 'a' ], 'a' ).hasChildren ).toBe( true );
		expect( rowOf( [ 'a' ], 'a' ).open ).toBe( true );
		expect( rowOf( [ 'a' ], 'c' ).open ).toBe( false );
		expect( rowOf( [ 'a' ], 'b' ).hasChildren ).toBe( false );

	} );

} );

describe( 'treeOrderIds', () => {

	it( '開閉に関係なく、親を先に木の上から並べる', () => {

		expect( treeOrderIds( TREE ) ).toEqual( [ 'a', 'a1', 'a2', 'a2x', 'b', 'c', 'c1' ] );

	} );

} );

describe( 'isSelfOrDescendant', () => {

	it( '自分と子孫は true', () => {

		expect( isSelfOrDescendant( TREE, 'a', 'a' ) ).toBe( true );
		expect( isSelfOrDescendant( TREE, 'a', 'a2x' ) ).toBe( true );

	} );

	it( '親や兄弟は false', () => {

		expect( isSelfOrDescendant( TREE, 'a2', 'a' ) ).toBe( false );
		expect( isSelfOrDescendant( TREE, 'a1', 'a2' ) ).toBe( false );

	} );

} );

describe( 'treeDragIds', () => {

	it( '選んでいない行を掴むと、その1件だけ', () => {

		expect( treeDragIds( TREE, new Set( [ 'b', 'c' ] ), 'a1' ) ).toEqual( [ 'a1' ] );

	} );

	it( '選んでいる行を掴むと、選んでいるものを木の上からの順に', () => {

		expect( treeDragIds( TREE, new Set( [ 'c1', 'b', 'a1' ] ), 'b' ) ).toEqual( [ 'a1', 'b', 'c1' ] );

	} );

	it( '選んだものの子孫は親に付いて動くので除く', () => {

		expect( treeDragIds( TREE, new Set( [ 'a2x', 'a', 'b' ] ), 'b' ) ).toEqual( [ 'a', 'b' ] );

	} );

} );

describe( 'treeDropPosition', () => {

	it( '上 1/4 で前、下 1/4 で後、真ん中で子', () => {

		expect( treeDropPosition( 2, 20 ) ).toBe( 'before' );
		expect( treeDropPosition( 10, 20 ) ).toBe( 'inside' );
		expect( treeDropPosition( 18, 20 ) ).toBe( 'after' );

	} );

	it( '境目ちょうどは子', () => {

		expect( treeDropPosition( 5, 20 ) ).toBe( 'inside' );
		expect( treeDropPosition( 15, 20 ) ).toBe( 'inside' );

	} );

} );

describe( 'treeDropTarget', () => {

	it( '前は同じ親のその位置', () => {

		expect( treeDropTarget( rowOf( [ 'a' ], 'a2' ), 'before' ) ).toEqual( { parentId: 'a', index: 1, depth: 1 } );

	} );

	it( '後は同じ親の次の位置', () => {

		expect( treeDropTarget( rowOf( [ 'a' ], 'a2' ), 'after' ) ).toEqual( { parentId: 'a', index: 2, depth: 1 } );

	} );

	it( '開いている親の後は、その親の先頭の子', () => {

		expect( treeDropTarget( rowOf( [ 'a' ], 'a' ), 'after' ) ).toEqual( { parentId: 'a', index: 0, depth: 1 } );

	} );

	it( '閉じている親の後は、同じ親の次の位置', () => {

		expect( treeDropTarget( rowOf( [], 'a' ), 'after' ) ).toEqual( { parentId: null, index: 1, depth: 0 } );

	} );

	it( '子はその行の子の末尾', () => {

		expect( treeDropTarget( rowOf( [], 'a' ), 'inside' ) ).toEqual( { parentId: 'a', index: 2, depth: 1 } );
		expect( treeDropTarget( rowOf( [], 'b' ), 'inside' ) ).toEqual( { parentId: 'b', index: 0, depth: 1 } );

	} );

} );

describe( 'canDropInto', () => {

	it( '根の並びへはいつも落とせる', () => {

		expect( canDropInto( TREE, [ 'a' ], null ) ).toBe( true );

	} );

	it( '自分や自分の子孫の下へは落とせない', () => {

		expect( canDropInto( TREE, [ 'a' ], 'a' ) ).toBe( false );
		expect( canDropInto( TREE, [ 'b', 'a' ], 'a2x' ) ).toBe( false );

	} );

	it( 'それ以外の親の下へは落とせる', () => {

		expect( canDropInto( TREE, [ 'a2' ], 'c' ) ).toBe( true );
		expect( canDropInto( TREE, [ 'a2' ], 'a1' ) ).toBe( true );

	} );

} );

describe( 'treeMoveOf', () => {

	it( '同じ親の中で前から抜くものの数だけ index を詰める', () => {

		const move = treeMoveOf( TREE, [ 'a' ], { parentId: null, index: 2, depth: 0 } );

		expect( move ).toEqual( { ids: [ 'a' ], parentId: null, index: 1 } );

	} );

	it( '後ろから抜くものは index に響かない', () => {

		const move = treeMoveOf( TREE, [ 'c' ], { parentId: null, index: 0, depth: 0 } );

		expect( move ).toEqual( { ids: [ 'c' ], parentId: null, index: 0 } );

	} );

	it( '別の親から来るものは index に響かない', () => {

		const move = treeMoveOf( TREE, [ 'a1', 'c1' ], { parentId: 'a', index: 2, depth: 1 } );

		expect( move ).toEqual( { ids: [ 'a1', 'c1' ], parentId: 'a', index: 1 } );

	} );

} );

describe( 'moveTreeNodes', () => {

	it( '同じ親の中で並べ替える', () => {

		const moved = moveTreeNodes( TREE, { ids: [ 'a' ], parentId: null, index: 1 } );

		expect( shapeOf( moved ) ).toBe( 'b,a(a1,a2(a2x)),c(c1)' );

	} );

	it( '子孫ごと別の親へ付け替え、ids の順に差し込む', () => {

		const moved = moveTreeNodes( TREE, { ids: [ 'a2', 'b' ], parentId: 'c', index: 0 } );

		expect( shapeOf( moved ) ).toBe( 'a(a1),c(a2(a2x),b,c1)' );

	} );

	it( '子の無かった節の下へ入れる', () => {

		const moved = moveTreeNodes( TREE, { ids: [ 'c1' ], parentId: 'b', index: 0 } );

		expect( shapeOf( moved ) ).toBe( 'a(a1,a2(a2x)),b(c1),c' );

	} );

	it( '元の木は変えない', () => {

		moveTreeNodes( TREE, { ids: [ 'a1' ], parentId: null, index: 0 } );

		expect( shapeOf( TREE ) ).toBe( 'a(a1,a2(a2x)),b,c(c1)' );

	} );

} );
