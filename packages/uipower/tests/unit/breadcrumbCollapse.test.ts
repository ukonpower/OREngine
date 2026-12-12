import { describe, expect, it } from 'vitest';

import { collapseBreadcrumbs } from '../../src/lib/breadcrumbCollapse';

// 区切りは前後の間隔込みで 10px、「…」は 10px とする
const measure = ( itemWidths: number[], availableWidth: number ) => {

	return { itemWidths, separatorWidth: 10, ellipsisWidth: 10, availableWidth };

};

describe( 'collapseBreadcrumbs', () => {

	it( '全部が入るなら何も省かない', () => {

		// 50 + 10 + 50 + 10 + 50 = 170
		expect( collapseBreadcrumbs( measure( [ 50, 50, 50 ], 170 ) ) ).toEqual( { hiddenCount: 0, shrinkLast: false } );

	} );

	it( '入らないときは先頭の次から省き、末尾に近い階層を残す', () => {

		// 1 個省く: 50 + 10 + 10(…) + 10 + 50 + 10 + 50 = 190
		expect( collapseBreadcrumbs( measure( [ 50, 50, 50, 50 ], 190 ) ) ).toEqual( { hiddenCount: 1, shrinkLast: false } );

	} );

	it( '入るまで省く数を増やす', () => {

		// 2 個省く: 50 + 10 + 10(…) + 10 + 50 = 130
		expect( collapseBreadcrumbs( measure( [ 50, 50, 50, 50 ], 130 ) ) ).toEqual( { hiddenCount: 2, shrinkLast: false } );

	} );

	it( '先頭・「…」・末尾だけでも入らないときは末尾を縮める', () => {

		expect( collapseBreadcrumbs( measure( [ 50, 50, 50, 50 ], 100 ) ) ).toEqual( { hiddenCount: 2, shrinkLast: true } );

	} );

	it( '項目が 2 つ以下なら省かず、入らなければ末尾を縮める', () => {

		expect( collapseBreadcrumbs( measure( [ 50, 50 ], 110 ) ) ).toEqual( { hiddenCount: 0, shrinkLast: false } );
		expect( collapseBreadcrumbs( measure( [ 50, 50 ], 80 ) ) ).toEqual( { hiddenCount: 0, shrinkLast: true } );
		expect( collapseBreadcrumbs( measure( [ 50 ], 30 ) ) ).toEqual( { hiddenCount: 0, shrinkLast: true } );

	} );

	it( '項目が無ければ何もしない', () => {

		expect( collapseBreadcrumbs( measure( [], 0 ) ) ).toEqual( { hiddenCount: 0, shrinkLast: false } );

	} );

	it( '短い項目を 1 つ省いても「…」の方が広ければ、さらに省く', () => {

		// 省かない: 140、1 個省く: 50 + 10 + 10(…) + 10 + 5 + 10 + 50 = 145、2 個省く: 50 + 10 + 10 + 10 + 50 = 130
		expect( collapseBreadcrumbs( measure( [ 50, 5, 5, 50 ], 135 ) ) ).toEqual( { hiddenCount: 2, shrinkLast: false } );

	} );

} );
