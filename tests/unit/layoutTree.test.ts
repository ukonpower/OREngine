import { describe, expect, it } from 'vitest';

import { collectPanes, createPane, createSplit, moveTab, selectTab, setRatios, splitPane } from '../../src/lib/layoutTree';

import type { LayoutNode, PaneNode, SplitNode } from '../../src/lib/layoutTree';

// 横に2つの pane を並べた木。left = [ a, b, c ] / right = [ d ]
const twoPanes = () => {

	const left = createPane( [ 'a', 'b', 'c' ] );
	const right = createPane( [ 'd' ] );
	const root = createSplit( 'horizontal', [ { ratio: 0.5, node: left }, { ratio: 0.5, node: right } ] );

	return { root, left, right };

};

const tabsOf = ( root: LayoutNode ) => {

	const result: string[][] = [];

	for ( const pane of collectPanes( root ) ) {

		result.push( pane.tabs );

	}

	return result;

};

describe( 'moveTab（同じ pane の並べ替え）', () => {

	it( '後ろへ動かすと、index は自分を含む移動前の並びで数える', () => {

		const { root, left } = twoPanes();

		// a を c の後ろ（移動前の並びで index 3）へ
		const next = moveTab( root, left.id, 'a', left.id, 3 );

		expect( tabsOf( next ) ).toEqual( [[ 'b', 'c', 'a' ], [ 'd' ]] );
		expect( collectPanes( next )[ 0 ].active ).toBe( 'a' );

	} );

	it( '前へ動かす', () => {

		const { root, left } = twoPanes();
		const next = moveTab( root, left.id, 'c', left.id, 0 );

		expect( tabsOf( next ) ).toEqual( [[ 'c', 'a', 'b' ], [ 'd' ]] );

	} );

	it( '自分の両隣への挿入は並びが変わらないので、元の木をそのまま返す', () => {

		const { root, left } = twoPanes();

		expect( moveTab( root, left.id, 'b', left.id, 1 ) ).toBe( root );
		expect( moveTab( root, left.id, 'b', left.id, 2 ) ).toBe( root );

	} );

} );

describe( 'moveTab（別の pane へ）', () => {

	it( '移動先の index 位置へ挿してアクティブにする', () => {

		const { root, left, right } = twoPanes();
		const next = moveTab( root, left.id, 'b', right.id, 0 );

		expect( tabsOf( next ) ).toEqual( [[ 'a', 'c' ], [ 'b', 'd' ]] );
		expect( collectPanes( next )[ 1 ].active ).toBe( 'b' );

	} );

	it( '最後の1枚を抜いた pane は消え、split は畳まれて残りの pane だけになる', () => {

		const { root, left, right } = twoPanes();
		const next = moveTab( root, right.id, 'd', left.id );

		expect( next.type ).toBe( 'pane' );
		expect( ( next as PaneNode ).tabs ).toEqual( [ 'a', 'b', 'c', 'd' ] );

	} );

	it( '前に出ていたタブを抜いたら、その位置に来たタブを前に出す', () => {

		const { root, left, right } = twoPanes();
		const selected = selectTab( root, left.id, 'b' );
		const next = moveTab( selected, left.id, 'b', right.id );

		expect( collectPanes( next )[ 0 ].active ).toBe( 'c' );

	} );

	it( '移動先に同じタブがあるときは何もしない', () => {

		const left = createPane( [ 'a', 'x' ] );
		const right = createPane( [ 'x' ] );
		const root = createSplit( 'horizontal', [ { ratio: 0.5, node: left }, { ratio: 0.5, node: right } ] );

		expect( moveTab( root, left.id, 'x', right.id ) ).toBe( root );

	} );

} );

describe( 'splitPane', () => {

	it( '縦に並んだ pane を右で分けると、その pane の場所が横の split になる', () => {

		const top = createPane( [ 'a', 'b' ] );
		const bottom = createPane( [ 'c' ] );
		const root = createSplit( 'vertical', [ { ratio: 0.6, node: top }, { ratio: 0.4, node: bottom } ] );

		const next = splitPane( root, bottom.id, 'right', top.id, 'b' ) as SplitNode;

		expect( next.direction ).toBe( 'vertical' );
		expect( next.children[ 0 ].ratio ).toBeCloseTo( 0.6 );

		const inner = next.children[ 1 ].node as SplitNode;

		expect( inner.direction ).toBe( 'horizontal' );
		expect( tabsOf( inner ) ).toEqual( [[ 'c' ], [ 'b' ]] );

	} );

	it( '親と同じ向きに分けると入れ子にせず平らに並べ、分けた pane の取り分を半々にする', () => {

		const { root, left, right } = twoPanes();
		const next = splitPane( root, right.id, 'left', left.id, 'a' ) as SplitNode;

		expect( next.direction ).toBe( 'horizontal' );
		expect( tabsOf( next ) ).toEqual( [[ 'b', 'c' ], [ 'a' ], [ 'd' ]] );
		expect( next.children[ 0 ].ratio ).toBeCloseTo( 0.5 );
		expect( next.children[ 1 ].ratio ).toBeCloseTo( 0.25 );
		expect( next.children[ 2 ].ratio ).toBeCloseTo( 0.25 );

	} );

	it( '抜いた結果 pane が消えると、残りの区画で比率を按分し直す', () => {

		const { root, left, right } = twoPanes();
		const next = splitPane( root, left.id, 'top', right.id, 'd' );

		expect( next.type ).toBe( 'split' );
		expect( ( next as SplitNode ).direction ).toBe( 'vertical' );
		expect( tabsOf( next ) ).toEqual( [[ 'd' ], [ 'a', 'b', 'c' ]] );

	} );

	it( '唯一のタブで自分自身を分けても元に戻るだけなので、元の木をそのまま返す', () => {

		const { root, right } = twoPanes();

		expect( splitPane( root, right.id, 'left', right.id, 'd' ) ).toBe( root );

	} );

	it( '複数のタブがある pane は、自分自身を分けられる', () => {

		const { root, left } = twoPanes();
		const next = splitPane( root, left.id, 'bottom', left.id, 'c' ) as SplitNode;

		const leftColumn = next.children[ 0 ].node as SplitNode;

		expect( leftColumn.direction ).toBe( 'vertical' );
		expect( tabsOf( leftColumn ) ).toEqual( [[ 'a', 'b' ], [ 'c' ]] );

	} );

} );

describe( 'selectTab / setRatios', () => {

	it( '既に前に出ているタブや pane に無いタブの指定は、元の木をそのまま返す', () => {

		const { root, left } = twoPanes();

		expect( selectTab( root, left.id, 'a' ) ).toBe( root );
		expect( selectTab( root, left.id, 'd' ) ).toBe( root );

	} );

	it( '比率の個数が合わない指定は何もしない', () => {

		const { root } = twoPanes();

		expect( setRatios( root, root.id, [ 1 ] ) ).toBe( root );

		const next = setRatios( root, root.id, [ 0.3, 0.7 ] ) as SplitNode;

		expect( next.children[ 1 ].ratio ).toBe( 0.7 );

	} );

} );
