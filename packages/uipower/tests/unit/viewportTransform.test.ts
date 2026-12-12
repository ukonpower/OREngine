import { describe, expect, it } from 'vitest';

import {
	VIEWPORT_MAX_SCALE,
	VIEWPORT_MIN_SCALE,
	clampViewportScale,
	contentRectToScreen,
	contentToScreen,
	distanceToSegment,
	findPathAt,
	findPointAt,
	findRectAt,
	fitView,
	hitTestBoxes,
	hitTestHandle,
	hitTestPath,
	hitTestRect,
	pinchView,
	pointInPolygon,
	resizeRectByHandle,
	screenToContent,
	stepViewportScale,
	wheelGesture,
	wheelZoomFactor,
	zoomViewAt,
} from '../../src/lib/viewportTransform';

describe( 'clampViewportScale', () => {

	it( '1/16〜32 倍の範囲に収める', () => {

		expect( clampViewportScale( 0.001 ) ).toBe( VIEWPORT_MIN_SCALE );
		expect( clampViewportScale( 100 ) ).toBe( VIEWPORT_MAX_SCALE );
		expect( clampViewportScale( 2 ) ).toBe( 2 );

	} );

} );

describe( 'stepViewportScale', () => {

	it( '2 の累乗の段へ上下に移る', () => {

		expect( stepViewportScale( 1, 1 ) ).toBe( 2 );
		expect( stepViewportScale( 1, - 1 ) ).toBe( 0.5 );

	} );

	it( '段の間の値からは隣の段へ移る', () => {

		expect( stepViewportScale( 0.7, 1 ) ).toBe( 1 );
		expect( stepViewportScale( 0.7, - 1 ) ).toBe( 0.5 );

	} );

	it( '範囲の端では止まる', () => {

		expect( stepViewportScale( VIEWPORT_MAX_SCALE, 1 ) ).toBe( VIEWPORT_MAX_SCALE );
		expect( stepViewportScale( VIEWPORT_MIN_SCALE, - 1 ) ).toBe( VIEWPORT_MIN_SCALE );

	} );

} );

describe( 'wheelGesture', () => {

	it( 'ctrlKey 付き（トラックパッドのピンチ）は拡大縮小', () => {

		expect( wheelGesture( { deltaX: 0, deltaY: 3.5, deltaMode: 0, ctrlKey: true } ) ).toBe( "zoom" );

	} );

	it( 'マウスのホイールの 1 目盛りは拡大縮小', () => {

		expect( wheelGesture( { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false } ) ).toBe( "zoom" );
		expect( wheelGesture( { deltaX: 0, deltaY: 3, deltaMode: 1, ctrlKey: false } ) ).toBe( "zoom" );

	} );

	it( '横の成分・細かい値を持つもの（トラックパッドの 2 本指）は移動', () => {

		expect( wheelGesture( { deltaX: 2, deltaY: 100, deltaMode: 0, ctrlKey: false } ) ).toBe( "pan" );
		expect( wheelGesture( { deltaX: 0, deltaY: 1.5, deltaMode: 0, ctrlKey: false } ) ).toBe( "pan" );
		expect( wheelGesture( { deltaX: 0, deltaY: 12, deltaMode: 0, ctrlKey: false } ) ).toBe( "pan" );

	} );

} );

describe( 'wheelZoomFactor', () => {

	it( '上へ回すと拡大し、下へ回すと縮小する', () => {

		expect( wheelZoomFactor( { deltaX: 0, deltaY: - 100, deltaMode: 0, ctrlKey: false } ) ).toBeGreaterThan( 1 );
		expect( wheelZoomFactor( { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false } ) ).toBeLessThan( 1 );

	} );

	it( '同じ量を上下に回すと元の拡大率に戻る', () => {

		const zoomIn = wheelZoomFactor( { deltaX: 0, deltaY: - 100, deltaMode: 0, ctrlKey: false } );
		const zoomOut = wheelZoomFactor( { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false } );

		expect( zoomIn * zoomOut ).toBeCloseTo( 1 );

	} );

} );

describe( 'contentToScreen / screenToContent', () => {

	const view = { scale: 2, x: 10, y: 20 };

	it( '中身の座標を拡大率と表示位置で画面の座標へ直す', () => {

		expect( contentToScreen( view, { x: 5, y: 5 } ) ).toEqual( { x: 20, y: 30 } );

	} );

	it( '画面の座標から戻すと元の中身の座標になる', () => {

		const screen = contentToScreen( view, { x: 7, y: - 3 } );

		expect( screenToContent( view, screen ) ).toEqual( { x: 7, y: - 3 } );

	} );

	it( '矩形は位置と大きさの両方を直す', () => {

		expect( contentRectToScreen( view, { x: 1, y: 2, width: 3, height: 4 } ) ).toEqual( { x: 12, y: 24, width: 6, height: 8 } );

	} );

} );

describe( 'zoomViewAt', () => {

	it( '画面上の点の下にある中身の点を動かさずに拡大する', () => {

		const view = { scale: 1, x: 0, y: 0 };
		const screenPoint = { x: 100, y: 50 };
		const before = screenToContent( view, screenPoint );

		const zoomed = zoomViewAt( view, screenPoint, 4 );
		const after = screenToContent( zoomed, screenPoint );

		expect( zoomed.scale ).toBe( 4 );
		expect( after.x ).toBeCloseTo( before.x );
		expect( after.y ).toBeCloseTo( before.y );

	} );

	it( '拡大率は範囲に収める', () => {

		const zoomed = zoomViewAt( { scale: 1, x: 0, y: 0 }, { x: 0, y: 0 }, 1000 );

		expect( zoomed.scale ).toBe( VIEWPORT_MAX_SCALE );

	} );

} );

describe( 'pinchView', () => {

	it( '2 点の距離の比で拡大率を変え、始めの中点の下の中身の点を今の中点へ運ぶ', () => {

		const startView = { scale: 1, x: 0, y: 0 };
		const startCenter = { x: 100, y: 100 };
		const center = { x: 150, y: 120 };

		const view = pinchView( startView, startCenter, 50, center, 100 );

		expect( view.scale ).toBe( 2 );
		expect( contentToScreen( view, { x: 100, y: 100 } ) ).toEqual( center );

	} );

	it( '始めの距離が 0 なら拡大率を変えずに移動だけする', () => {

		const view = pinchView( { scale: 1, x: 0, y: 0 }, { x: 0, y: 0 }, 0, { x: 10, y: 5 }, 30 );

		expect( view ).toEqual( { scale: 1, x: 10, y: 5 } );

	} );

} );

describe( 'fitView', () => {

	it( '中身全体が余白の内側に収まる拡大率にして中央に置く', () => {

		// 余白 10 の内側は 180 × 80。幅 400 → 0.45 倍、高さ 100 → 0.8 倍なので小さい方の 0.45 倍
		const view = fitView( 400, 100, 200, 100, 10 );

		expect( view.scale ).toBeCloseTo( 0.45 );
		expect( view.x ).toBeCloseTo( 10 );
		expect( view.y ).toBeCloseTo( ( 100 - 45 ) / 2 );

	} );

	it( '中身の大きさが 0 なら等倍で置く', () => {

		expect( fitView( 0, 0, 200, 100, 10 ).scale ).toBe( 1 );

	} );

} );

describe( 'hitTestHandle', () => {

	const rect = { x: 10, y: 10, width: 100, height: 50 };

	it( '四隅のつまみの範囲に当たったらそのつまみを返す', () => {

		expect( hitTestHandle( rect, { x: 11, y: 9 }, 1, 7 ) ).toBe( "nw" );
		expect( hitTestHandle( rect, { x: 110, y: 10 }, 1, 7 ) ).toBe( "ne" );
		expect( hitTestHandle( rect, { x: 10, y: 60 }, 1, 7 ) ).toBe( "sw" );
		expect( hitTestHandle( rect, { x: 112, y: 62 }, 1, 7 ) ).toBe( "se" );

	} );

	it( 'つまみの外なら undefined を返す', () => {

		expect( hitTestHandle( rect, { x: 50, y: 30 }, 1, 7 ) ).toBeUndefined();

	} );

	it( 'つまみの大きさは画面上の px なので、拡大すると中身の単位では小さくなる', () => {

		// 隅から 3 離れた点。等倍なら半辺 3.5 の内側、4 倍なら半辺 0.875 の外側
		expect( hitTestHandle( rect, { x: 13, y: 10 }, 1, 7 ) ).toBe( "nw" );
		expect( hitTestHandle( rect, { x: 13, y: 10 }, 4, 7 ) ).toBeUndefined();

	} );

} );

describe( 'hitTestRect / findRectAt', () => {

	const rects = [
		{ id: "back", x: 0, y: 0, width: 100, height: 100 },
		{ id: "front", x: 50, y: 50, width: 100, height: 100 },
	];

	it( '辺の上を含めて矩形の中にあるかを返す', () => {

		expect( hitTestRect( rects[ 0 ], { x: 100, y: 100 } ) ).toBe( true );
		expect( hitTestRect( rects[ 0 ], { x: 101, y: 50 } ) ).toBe( false );

	} );

	it( '重なっている所では最も手前（配列の後ろ）の id を返す', () => {

		expect( findRectAt( rects, { x: 75, y: 75 } ) ).toBe( "front" );
		expect( findRectAt( rects, { x: 25, y: 25 } ) ).toBe( "back" );

	} );

	it( 'どれにも当たらなければ undefined を返す', () => {

		expect( findRectAt( rects, { x: 200, y: 200 } ) ).toBeUndefined();

	} );

} );

describe( 'hitTestBoxes', () => {

	const rects = [
		{ id: "a", x: 0, y: 0, width: 100, height: 100 },
		{ id: "b", x: 50, y: 50, width: 100, height: 100 },
	];

	it( '選んでいる枠のつまみに当たったら、そのつまみを返す', () => {

		expect( hitTestBoxes( rects, "a", { x: 100, y: 100 }, 1, 7 ) ).toEqual( { id: "a", handle: "se" } );

	} );

	it( '重なっている所では、選んでいる枠を手前の枠より優先する', () => {

		expect( hitTestBoxes( rects, "a", { x: 75, y: 75 }, 1, 7 ) ).toEqual( { id: "a" } );
		expect( hitTestBoxes( rects, undefined, { x: 75, y: 75 }, 1, 7 ) ).toEqual( { id: "b" } );

	} );

	it( '選んでいない枠の隅はつまみとして扱わない', () => {

		expect( hitTestBoxes( rects, "a", { x: 150, y: 150 }, 1, 7 ) ).toEqual( { id: "b" } );

	} );

	it( 'どの枠にも当たらなければ undefined を返す', () => {

		expect( hitTestBoxes( rects, "a", { x: 300, y: 300 }, 1, 7 ) ).toBeUndefined();

	} );

} );

describe( 'resizeRectByHandle', () => {

	const rect = { x: 10, y: 10, width: 100, height: 50 };

	it( 'つまみの隅だけを動かし、対角の隅は動かさない', () => {

		expect( resizeRectByHandle( rect, "se", 20, 10 ) ).toEqual( { x: 10, y: 10, width: 120, height: 60 } );
		expect( resizeRectByHandle( rect, "nw", 5, - 5 ) ).toEqual( { x: 15, y: 5, width: 95, height: 55 } );
		expect( resizeRectByHandle( rect, "ne", 10, 5 ) ).toEqual( { x: 10, y: 15, width: 110, height: 45 } );
		expect( resizeRectByHandle( rect, "sw", - 10, 5 ) ).toEqual( { x: 0, y: 10, width: 110, height: 55 } );

	} );

	it( '対角の隅を越えたら向きを入れ替えて幅・高さを正に保つ', () => {

		expect( resizeRectByHandle( rect, "se", - 130, - 70 ) ).toEqual( { x: - 20, y: - 10, width: 30, height: 20 } );

	} );

} );

describe( 'distanceToSegment', () => {

	const a = { x: 0, y: 0 };
	const b = { x: 10, y: 0 };

	it( '線分の途中に最も近い点があるときは、線までの垂直の距離を返す', () => {

		expect( distanceToSegment( { x: 5, y: 3 }, a, b ) ).toBe( 3 );

	} );

	it( '線分の端より外では、近い方の端までの距離を返す', () => {

		expect( distanceToSegment( { x: 13, y: 4 }, a, b ) ).toBe( 5 );
		expect( distanceToSegment( { x: - 3, y: - 4 }, a, b ) ).toBe( 5 );

	} );

	it( '両端が同じ位置なら、その点までの距離を返す', () => {

		expect( distanceToSegment( { x: 3, y: 4 }, a, a ) ).toBe( 5 );

	} );

} );

describe( 'pointInPolygon', () => {

	// 右下が欠けた L 字
	const polygon = [
		{ x: 0, y: 0 },
		{ x: 100, y: 0 },
		{ x: 100, y: 50 },
		{ x: 50, y: 50 },
		{ x: 50, y: 100 },
		{ x: 0, y: 100 },
	];

	it( '中の点は true、外の点は false を返す', () => {

		expect( pointInPolygon( polygon, { x: 25, y: 75 } ) ).toBe( true );
		expect( pointInPolygon( polygon, { x: 75, y: 25 } ) ).toBe( true );
		expect( pointInPolygon( polygon, { x: 150, y: 25 } ) ).toBe( false );

	} );

	it( 'へこんだ所は外として扱う', () => {

		expect( pointInPolygon( polygon, { x: 75, y: 75 } ) ).toBe( false );

	} );

} );

describe( 'hitTestPath', () => {

	const points = [ { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 } ];

	it( '線の近くは当たり、掴める幅は拡大率で中身の単位へ直す', () => {

		expect( hitTestPath( points, false, { x: 50, y: 3 }, 1, 8 ) ).toBe( true );
		expect( hitTestPath( points, false, { x: 50, y: 3 }, 2, 8 ) ).toBe( false );

	} );

	it( '閉じていない形は、中と、終点から始点へ戻る辺が当たらない', () => {

		expect( hitTestPath( points, false, { x: 80, y: 40 }, 1, 8 ) ).toBe( false );
		expect( hitTestPath( points, false, { x: 50, y: 50 }, 1, 8 ) ).toBe( false );

	} );

	it( '閉じた形は、中と、終点から始点へ戻る辺も当たる', () => {

		expect( hitTestPath( points, true, { x: 80, y: 40 }, 1, 8 ) ).toBe( true );
		expect( hitTestPath( points, true, { x: 50, y: 50 }, 1, 8 ) ).toBe( true );
		expect( hitTestPath( points, true, { x: 20, y: 80 }, 1, 8 ) ).toBe( false );

	} );

} );

describe( 'findPathAt', () => {

	const paths = [
		{ id: "a", closed: true, points: [ { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 } ] },
		{ id: "b", closed: true, points: [ { x: 50, y: 50 }, { x: 150, y: 50 }, { x: 150, y: 150 }, { x: 50, y: 150 } ] },
		{ id: "c", points: [ { x: 200, y: 0 }, { x: 300, y: 0 } ] },
	];

	it( '重なっている所では手前（配列の後ろ）を返す', () => {

		expect( findPathAt( paths, undefined, { x: 75, y: 75 }, 1, 8 ) ).toBe( "b" );

	} );

	it( '重なっている所では、選んでいるものを手前のものより優先する', () => {

		expect( findPathAt( paths, "a", { x: 75, y: 75 }, 1, 8 ) ).toBe( "a" );

	} );

	it( '閉じていない線は線の近くだけ当たる', () => {

		expect( findPathAt( paths, undefined, { x: 250, y: 2 }, 1, 8 ) ).toBe( "c" );
		expect( findPathAt( paths, undefined, { x: 250, y: 20 }, 1, 8 ) ).toBeUndefined();

	} );

} );

describe( 'findPointAt', () => {

	const points = [
		{ id: "a", x: 10, y: 10 },
		{ id: "b", x: 14, y: 10 },
		{ id: "c", x: 100, y: 100 },
	];

	it( '重なっている所では手前（配列の後ろ）を返す', () => {

		expect( findPointAt( points, { x: 12, y: 10 }, 1, 8 ) ).toBe( "b" );

	} );

	it( '掴める大きさは拡大率で中身の単位へ直す', () => {

		expect( findPointAt( points, { x: 104, y: 100 }, 1, 8 ) ).toBe( "c" );
		expect( findPointAt( points, { x: 104, y: 100 }, 4, 8 ) ).toBeUndefined();

	} );

	it( 'どの点にも当たらなければ undefined を返す', () => {

		expect( findPointAt( points, { x: 50, y: 50 }, 1, 8 ) ).toBeUndefined();

	} );

} );
