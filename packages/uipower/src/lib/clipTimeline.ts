import { findSnapTarget } from './snap';

// ClipTimeline の計算（時刻と画面の位置の変換・表示範囲・目盛り・帯を動かすときの止め方）。時刻の単位は秒

/*-------------------------------
	Types
-------------------------------*/

export type ClipTimelineClip = {
	id: string;
	start: number;
	length: number;
	label?: string;
	// false にすると、帯の中のドラッグで動かせない。既定は true
	movable?: boolean;
	// false にすると、両端のつまみを出さず長さを変えられない。既定は true
	resizable?: boolean;
};

export type ClipTimelineTrack = {
	id: string;
	clips: ClipTimelineClip[];
	// 名前の列に出すトラックの名前
	label?: string;
	// 名前の字下げの段数。親子のあるトラックの子を下げる
	indent?: number;
};

export type ClipRange = {
	start: number;
	length: number;
};

// 表示範囲。左端の時刻と、1 秒あたりの画面上の幅（px）
export type TimelineView = {
	start: number;
	pxPerSecond: number;
};

// 帯が動ける範囲。隣の帯の端か、0 秒・全体の長さ
export type ClipBounds = {
	lower: number;
	upper: number;
};

// どこをつかんで動かすか。帯の中・始まりのつまみ・終わりのつまみ
export type ClipDragMode = "move" | "start" | "end";

export type ClipDragContext = {
	bounds: ClipBounds;
	// 吸い付く先の時刻
	snapCandidates: readonly number[];
	pxPerSecond: number;
	snapThresholdPx: number;
	minLengthPx: number;
};

/*-------------------------------
	View
-------------------------------*/

// 拡大の上限（1 秒あたりの px）。最も細かい 0.1 秒の目盛りが 200px 間隔になるところ
export const MAX_PX_PER_SECOND = 2000;

// 目盛りの刻みの候補（秒）。細かい順
export const RULER_STEPS = [ 0.1, 0.2, 0.5, 1, 2, 5, 10, 30, 60, 120, 300 ];

// 時刻を、表示範囲の左端からの画面上の位置（px）にする
export const timeToX = ( time: number, view: TimelineView ): number => {

	return ( time - view.start ) * view.pxPerSecond;

};

// 表示範囲の左端からの画面上の位置（px）を時刻にする
export const xToTime = ( x: number, view: TimelineView ): number => {

	return view.start + x / view.pxPerSecond;

};

// 全体の長さがちょうど幅に収まる表示範囲
export const fitView = ( widthPx: number, duration: number ): TimelineView => {

	return { start: 0, pxPerSecond: widthPx / duration };

};

// 表示範囲を、全体が収まる縮小から MAX_PX_PER_SECOND までの拡大、0 秒から全体の長さまでの位置に収める
export const clampView = ( view: TimelineView, duration: number, widthPx: number ): TimelineView => {

	const minPxPerSecond = widthPx / duration;
	const maxPxPerSecond = Math.max( minPxPerSecond, MAX_PX_PER_SECOND );
	const pxPerSecond = Math.min( maxPxPerSecond, Math.max( minPxPerSecond, view.pxPerSecond ) );

	const visibleDuration = widthPx / pxPerSecond;
	const maxStart = Math.max( 0, duration - visibleDuration );
	const start = Math.min( maxStart, Math.max( 0, view.start ) );

	return { start, pxPerSecond };

};

// pivotX（画面上の位置）の下の時刻を動かさずに factor 倍に拡大する
export const zoomView = ( view: TimelineView, pivotX: number, factor: number, duration: number, widthPx: number ): TimelineView => {

	const pivotTime = xToTime( pivotX, view );
	const scaled = clampView( { start: view.start, pxPerSecond: view.pxPerSecond * factor }, duration, widthPx );
	const start = pivotTime - pivotX / scaled.pxPerSecond;

	return clampView( { start, pxPerSecond: scaled.pxPerSecond }, duration, widthPx );

};

// 画面上で dxPx だけ右の時刻が左端に来るよう横に動かす
export const panView = ( view: TimelineView, dxPx: number, duration: number, widthPx: number ): TimelineView => {

	const start = view.start + dxPx / view.pxPerSecond;

	return clampView( { start, pxPerSecond: view.pxPerSecond }, duration, widthPx );

};

/*-------------------------------
	Ruler
-------------------------------*/

// 目盛りの数字が画面上で minSpacingPx より詰まらない最小の刻みを選ぶ。どれも詰まるなら最も粗い刻み
export const chooseRulerStep = ( pxPerSecond: number, minSpacingPx: number ): number => {

	for ( const step of RULER_STEPS ) {

		if ( step * pxPerSecond >= minSpacingPx ) return step;

	}

	return RULER_STEPS[ RULER_STEPS.length - 1 ];

};

// 表示範囲に入る目盛りの時刻。足し算を重ねると誤差がたまるので、刻みの何倍目かから求める
export const rulerTicks = ( view: TimelineView, widthPx: number, step: number ): number[] => {

	const endTime = xToTime( widthPx, view );
	const firstIndex = Math.ceil( view.start / step );
	const lastIndex = Math.floor( endTime / step );

	const ticks: number[] = [];

	for ( let i = firstIndex; i <= lastIndex; i ++ ) {

		ticks.push( i * step );

	}

	return ticks;

};

/*-------------------------------
	Clip
-------------------------------*/

// 帯が動ける範囲。同じトラックで前にある帯の終わりから、後ろにある帯の始まりまで。隣が無ければ 0 秒・全体の長さ
export const clipBounds = ( clips: readonly ClipTimelineClip[], clipId: string, duration: number ): ClipBounds => {

	let target: ClipTimelineClip | undefined = undefined;

	for ( const clip of clips ) {

		if ( clip.id === clipId ) target = clip;

	}

	let lower = 0;
	let upper = duration;

	if ( ! target ) return { lower, upper };

	for ( const clip of clips ) {

		if ( clip.id === clipId ) continue;

		if ( clip.start < target.start ) {

			lower = Math.max( lower, clip.start + clip.length );

		} else {

			upper = Math.min( upper, clip.start );

		}

	}

	return { lower, upper };

};

// 吸い付く先の時刻。動かしている帯を除くすべてのトラックの帯の両端と、再生位置
export const clipSnapCandidates = ( tracks: readonly ClipTimelineTrack[], excludeClipId: string, currentTime: number ): number[] => {

	const candidates: number[] = [ currentTime ];

	for ( const track of tracks ) {

		for ( const clip of track.clips ) {

			if ( clip.id === excludeClipId ) continue;

			candidates.push( clip.start );
			candidates.push( clip.start + clip.length );

		}

	}

	return candidates;

};

// 帯ごと動かすときの吸い付き。始まりと終わりのうち、吸い付く先に近い方の端を合わせた始まりを返す
const snapMove = ( start: number, length: number, context: ClipDragContext ): number => {

	const end = start + length;
	const startTarget = findSnapTarget( start, context.snapCandidates, context.pxPerSecond, context.snapThresholdPx );
	const endTarget = findSnapTarget( end, context.snapCandidates, context.pxPerSecond, context.snapThresholdPx );

	if ( startTarget === undefined && endTarget === undefined ) return start;

	if ( startTarget === undefined ) return endTarget! - length;

	if ( endTarget === undefined ) return startTarget;

	const startDistance = Math.abs( startTarget - start );
	const endDistance = Math.abs( endTarget - end );

	if ( endDistance < startDistance ) return endTarget - length;

	return startTarget;

};

// 端ひとつの吸い付き。吸い付く先が無ければそのまま返す
const snapEdge = ( time: number, context: ClipDragContext ): number => {

	return findSnapTarget( time, context.snapCandidates, context.pxPerSecond, context.snapThresholdPx ) ?? time;

};

// つかんだところを deltaTime（秒）だけ動かした帯の範囲。吸い付かせてから、動ける範囲と最小の長さに収める
export const dragClip = ( mode: ClipDragMode, original: ClipRange, deltaTime: number, context: ClipDragContext ): ClipRange => {

	const bounds = context.bounds;
	const originalEnd = original.start + original.length;
	const minLength = context.minLengthPx / context.pxPerSecond;

	if ( mode === "move" ) {

		const snapped = snapMove( original.start + deltaTime, original.length, context );
		const maxStart = bounds.upper - original.length;
		const start = Math.max( bounds.lower, Math.min( maxStart, snapped ) );

		return { start, length: original.length };

	}

	if ( mode === "start" ) {

		const snapped = snapEdge( original.start + deltaTime, context );

		// 最小の長さより隣の帯と重ならないことを優先するので、下限で最後に抑える
		let start = Math.min( snapped, originalEnd - minLength );
		start = Math.max( start, bounds.lower );

		return { start, length: originalEnd - start };

	}

	const snapped = snapEdge( originalEnd + deltaTime, context );

	// 最小の長さより隣の帯と重ならないことを優先するので、上限で最後に抑える
	let end = Math.max( snapped, original.start + minLength );
	end = Math.min( end, bounds.upper );

	return { start: original.start, length: end - original.start };

};
