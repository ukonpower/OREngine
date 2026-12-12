import { describe, expect, it } from 'vitest';

import {
	MAX_PX_PER_SECOND,
	chooseRulerStep,
	clampView,
	clipBounds,
	clipSnapCandidates,
	dragClip,
	fitView,
	panView,
	rulerTicks,
	timeToX,
	xToTime,
	zoomView,
} from '../../src/lib/clipTimeline';

import type { ClipDragContext } from '../../src/lib/clipTimeline';

/*-------------------------------
	View
-------------------------------*/

describe( 'timeToX / xToTime', () => {

	const view = { start: 2, pxPerSecond: 100 };

	it( '時刻を表示範囲の左端からの位置にする', () => {

		expect( timeToX( 3.5, view ) ).toBe( 150 );

	} );

	it( '位置を時刻にする', () => {

		expect( xToTime( 150, view ) ).toBe( 3.5 );

	} );

} );

describe( 'fitView', () => {

	it( '全体の長さがちょうど幅に収まる', () => {

		expect( fitView( 800, 10 ) ).toEqual( { start: 0, pxPerSecond: 80 } );

	} );

} );

describe( 'clampView', () => {

	it( '全体が収まるより縮小しない', () => {

		expect( clampView( { start: 0, pxPerSecond: 10 }, 10, 800 ).pxPerSecond ).toBe( 80 );

	} );

	it( 'MAX_PX_PER_SECOND より拡大しない', () => {

		expect( clampView( { start: 0, pxPerSecond: 99999 }, 10, 800 ).pxPerSecond ).toBe( MAX_PX_PER_SECOND );

	} );

	it( '0 秒より前・全体の長さより後ろを見せない', () => {

		// 1 秒 = 160px なので幅 800px で 5 秒ぶん見える。左端は 0〜5 秒
		expect( clampView( { start: - 3, pxPerSecond: 160 }, 10, 800 ).start ).toBe( 0 );
		expect( clampView( { start: 8, pxPerSecond: 160 }, 10, 800 ).start ).toBe( 5 );

	} );

} );

describe( 'zoomView', () => {

	it( 'pivotX の下の時刻を動かさずに拡大する', () => {

		const view = { start: 0, pxPerSecond: 80 };
		const zoomed = zoomView( view, 400, 2, 10, 800 );

		expect( zoomed.pxPerSecond ).toBe( 160 );
		expect( xToTime( 400, zoomed ) ).toBe( xToTime( 400, view ) );

	} );

	it( '拡大の上限に当たっても pivotX の下の時刻を動かさない', () => {

		const view = { start: 1, pxPerSecond: 1000 };
		const zoomed = zoomView( view, 200, 10, 10, 800 );

		expect( zoomed.pxPerSecond ).toBe( MAX_PX_PER_SECOND );
		expect( xToTime( 200, zoomed ) ).toBeCloseTo( xToTime( 200, view ) );

	} );

} );

describe( 'panView', () => {

	it( '画面上の px を時刻に直して左端を動かす', () => {

		expect( panView( { start: 1, pxPerSecond: 160 }, 80, 10, 800 ).start ).toBe( 1.5 );

	} );

	it( '表示範囲の外へは動かさない', () => {

		expect( panView( { start: 1, pxPerSecond: 160 }, - 800, 10, 800 ).start ).toBe( 0 );

	} );

} );

/*-------------------------------
	Ruler
-------------------------------*/

describe( 'chooseRulerStep', () => {

	it( '数字の間隔が 80px 以上になる最小の刻みを選ぶ', () => {

		// 1 秒 = 100px のとき、0.5 秒は 50px、1 秒は 100px
		expect( chooseRulerStep( 100, 80 ) ).toBe( 1 );
		// 1 秒 = 800px のとき、0.1 秒がちょうど 80px
		expect( chooseRulerStep( 800, 80 ) ).toBe( 0.1 );
		// 1 秒 = 2px のとき、30 秒は 60px、60 秒は 120px
		expect( chooseRulerStep( 2, 80 ) ).toBe( 60 );

	} );

	it( 'どの刻みでも詰まるなら最も粗い 300 秒を選ぶ', () => {

		expect( chooseRulerStep( 0.01, 80 ) ).toBe( 300 );

	} );

} );

describe( 'rulerTicks', () => {

	it( '表示範囲に入る刻みの倍数を返す', () => {

		// 1.2 秒から 1.2 + 400 / 100 = 5.2 秒まで
		expect( rulerTicks( { start: 1.2, pxPerSecond: 100 }, 400, 1 ) ).toEqual( [ 2, 3, 4, 5 ] );

	} );

	it( '両端ちょうどの目盛りも含める', () => {

		expect( rulerTicks( { start: 0, pxPerSecond: 100 }, 300, 1 ) ).toEqual( [ 0, 1, 2, 3 ] );

	} );

} );

/*-------------------------------
	Clip
-------------------------------*/

describe( 'clipBounds', () => {

	const clips = [
		{ id: 'b', start: 4, length: 2 },
		{ id: 'a', start: 0.5, length: 1 },
		{ id: 'c', start: 8, length: 1 },
	];

	it( '前の帯の終わりから後ろの帯の始まりまで（並び順によらない）', () => {

		expect( clipBounds( clips, 'b', 10 ) ).toEqual( { lower: 1.5, upper: 8 } );

	} );

	it( '隣が無ければ 0 秒・全体の長さ', () => {

		expect( clipBounds( clips, 'a', 10 ) ).toEqual( { lower: 0, upper: 4 } );
		expect( clipBounds( clips, 'c', 10 ) ).toEqual( { lower: 6, upper: 10 } );

	} );

} );

describe( 'clipSnapCandidates', () => {

	it( '動かしている帯を除くすべての帯の両端と再生位置', () => {

		const tracks = [
			{ id: 't1', clips: [ { id: 'a', start: 1, length: 1 }, { id: 'b', start: 3, length: 1 } ] },
			{ id: 't2', clips: [ { id: 'c', start: 5, length: 2 } ] },
		];

		expect( clipSnapCandidates( tracks, 'b', 4.5 ) ).toEqual( [ 4.5, 1, 2, 5, 7 ] );

	} );

} );

describe( 'dragClip', () => {

	// 1 秒 = 100px。吸い付きは 6px（0.06 秒）以内、最小の長さは 4px（0.04 秒）
	const context: ClipDragContext = {
		bounds: { lower: 1, upper: 6 },
		snapCandidates: [],
		pxPerSecond: 100,
		snapThresholdPx: 6,
		minLengthPx: 4,
	};
	const original = { start: 2, length: 1 };

	it( '帯ごと動かすと長さを保ったまま始まりがずれる', () => {

		expect( dragClip( 'move', original, 0.5, context ) ).toEqual( { start: 2.5, length: 1 } );

	} );

	it( '帯ごと動かすと隣の帯の端で止まる', () => {

		expect( dragClip( 'move', original, - 3, context ) ).toEqual( { start: 1, length: 1 } );
		expect( dragClip( 'move', original, 5, context ) ).toEqual( { start: 5, length: 1 } );

	} );

	it( '帯ごと動かすと、始まりと終わりのうち吸い付く先に近い方の端が吸い付く', () => {

		// 始まり 2.5 は 2.53 まで 3px、終わり 3.5 は 3.48 まで 2px
		const snapping = { ...context, snapCandidates: [ 2.53, 3.48 ] };

		const moved = dragClip( 'move', original, 0.5, snapping );

		expect( moved.start ).toBeCloseTo( 2.48 );
		expect( moved.length ).toBe( 1 );

	} );

	it( '始まりのつまみは終わりを動かさずに始まりを動かす', () => {

		expect( dragClip( 'start', original, - 0.5, context ) ).toEqual( { start: 1.5, length: 1.5 } );

	} );

	it( '始まりのつまみは隣の帯の端と最小の長さで止まる', () => {

		expect( dragClip( 'start', original, - 3, context ) ).toEqual( { start: 1, length: 2 } );
		expect( dragClip( 'start', original, 2, context ).length ).toBeCloseTo( 0.04 );

	} );

	it( '終わりのつまみは始まりを動かさずに終わりを動かす', () => {

		expect( dragClip( 'end', original, 0.5, context ) ).toEqual( { start: 2, length: 1.5 } );

	} );

	it( '終わりのつまみは隣の帯の端と最小の長さで止まる', () => {

		expect( dragClip( 'end', original, 10, context ) ).toEqual( { start: 2, length: 4 } );
		expect( dragClip( 'end', original, - 2, context ).length ).toBeCloseTo( 0.04 );

	} );

	it( 'つまみは 6px 以内の吸い付く先に合う', () => {

		// 終わり 3.5 から 3.53 まで 3px
		const snapping = { ...context, snapCandidates: [ 3.53 ] };
		const resized = dragClip( 'end', original, 0.5, snapping );

		expect( resized.start ).toBe( 2 );
		expect( resized.start + resized.length ).toBeCloseTo( 3.53 );

	} );

	it( '吸い付いた先が隣の帯の向こうなら、隣の帯の端で止まる', () => {

		const snapping = { ...context, snapCandidates: [ 6.03 ] };

		expect( dragClip( 'end', original, 3, snapping ) ).toEqual( { start: 2, length: 4 } );

	} );

} );
