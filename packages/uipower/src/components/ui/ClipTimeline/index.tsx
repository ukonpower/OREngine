import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

import {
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
	type ClipDragContext,
	type ClipDragMode,
	type ClipRange,
	type ClipTimelineClip,
	type ClipTimelineTrack,
	type TimelineView,
} from '../../../lib/clipTimeline';
import { trackPointerDrag } from '../../../lib/pointerDrag';
import { formatTimecode } from '../../../lib/timecode';

import style from './index.module.scss';

export type { ClipRange, ClipTimelineClip, ClipTimelineTrack };

type Props = {
	// 全体の長さ（秒）
	duration: number;
	// 再生位置（秒）
	currentTime: number;
	onSeek: ( time: number ) => void;
	tracks: ClipTimelineTrack[];
	selectedClipId?: string;
	onSelectClip: ( id: string | undefined ) => void;
	onChangeClip: ( trackId: string, clipId: string, range: ClipRange ) => void;
	// 渡すと、左にトラックの名前（ClipTimelineTrack の label）の列をこの幅（px）で出す
	labelWidth?: number;
};

// 名前の字下げ 1 段の幅（px）
const LABEL_INDENT_PX = 12;

// 目盛りの数字の間隔の下限（画面上の px）
const RULER_MIN_SPACING_PX = 80;

// 動かしている端がほかの帯の端・再生位置に吸い付く距離（画面上の px）
const SNAP_THRESHOLD_PX = 6;

// 帯の長さの下限（画面上の px）
const MIN_CLIP_LENGTH_PX = 4;

// ホイール 1px あたりの拡大の割合。ピンチは ctrlKey 付きの小さな deltaY で届くので、割合を大きくする
const WHEEL_ZOOM_RATE = 0.002;
const PINCH_ZOOM_RATE = 0.01;

// deltaMode が行・ページ単位のホイールの量を px にする
const wheelDeltaToPx = ( delta: number, deltaMode: number, pagePx: number ) => {

	if ( deltaMode === WheelEvent.DOM_DELTA_LINE ) return delta * 16;

	if ( deltaMode === WheelEvent.DOM_DELTA_PAGE ) return delta * pagePx;

	return delta;

};

// 利用者が触った表示範囲を、今の幅と全体の長さに収める。幅と全体の長さが変わってもはみ出さないよう、使うたびに収め直す
const resolveView = ( view: TimelineView | null, widthPx: number, duration: number ) => {

	return clampView( view ?? fitView( widthPx, duration ), duration, widthPx );

};

/*-------------------------------
	Clip
-------------------------------*/

type ClipItemProps = {
	clip: ClipTimelineClip;
	view: TimelineView;
	selected: boolean;
	onPointerDown: ( e: ReactPointerEvent<HTMLDivElement>, mode: ClipDragMode ) => void;
};

// 帯 1 本。選んでいる間は両端に伸び縮みのつまみを出す
const ClipItem = ( props: ClipItemProps ) => {

	const clipStyle = {
		"--left": `${timeToX( props.clip.start, props.view )}px`,
		"--width": `${props.clip.length * props.view.pxPerSecond}px`,
	} as CSSProperties;

	let handleElms: ReactNode = null;

	if ( props.selected && props.clip.resizable !== false ) {

		// つまみを押したときは帯の移動を始めないよう、帯へ伝えない
		const onStartPointerDown = ( e: ReactPointerEvent<HTMLDivElement> ) => {

			e.stopPropagation();
			props.onPointerDown( e, "start" );

		};

		const onEndPointerDown = ( e: ReactPointerEvent<HTMLDivElement> ) => {

			e.stopPropagation();
			props.onPointerDown( e, "end" );

		};

		handleElms = <>
			<div className={style.clip_handle} data-edge="start" onPointerDown={onStartPointerDown} />
			<div className={style.clip_handle} data-edge="end" onPointerDown={onEndPointerDown} />
		</>;

	}

	const onPointerDown = ( e: ReactPointerEvent<HTMLDivElement> ) => {

		props.onPointerDown( e, "move" );

	};

	return <div className={style.clip} data-selected={props.selected} data-movable={props.clip.movable !== false} style={clipStyle} onPointerDown={onPointerDown}>
		<span className={style.clip_label}>{props.clip.label}</span>
		{handleElms}
	</div>;

};

/*-------------------------------
	Ruler
-------------------------------*/

// 目盛りの数字を並べる。刻みが 1 秒未満なら秒の小数まで出す
const RulerTicks = ( props: { view: TimelineView, width: number } ) => {

	const step = chooseRulerStep( props.view.pxPerSecond, RULER_MIN_SPACING_PX );
	const ticks = rulerTicks( props.view, props.width, step );

	let fractionDigits = 0;

	if ( step < 1 ) {

		fractionDigits = 1;

	}

	const tickElms: ReactNode[] = [];

	for ( const time of ticks ) {

		const tickStyle = { "--x": `${timeToX( time, props.view )}px` } as CSSProperties;

		tickElms.push( <div key={time} className={style.ruler_tick} style={tickStyle}>{formatTimecode( time, fractionDigits )}</div> );

	}

	return <>{tickElms}</>;

};

/*-------------------------------
	ClipTimeline
-------------------------------*/

// 区間の帯を並べるタイムライン。目盛り・再生位置・表示範囲（拡大率・位置）を、tracks の数だけ並べたトラックの行で共有する
export const ClipTimeline = ( props: Props ) => {

	const rootRef = useRef<HTMLDivElement>( null );

	const [ width, setWidth ] = useState( 0 );

	// 利用者が拡大・移動した表示範囲。まだ触っていなければ null で、全体を幅に収めて見せる
	const [ viewState, setViewState ] = useState<TimelineView | null>( null );

	// ドラッグとホイールは描画をまたいで続くので、props と寸法は ref で最新を引く
	const propsRef = useRef( props );
	propsRef.current = props;

	const widthRef = useRef( width );
	widthRef.current = width;

	const ready = width > 0 && props.duration > 0;

	let view: TimelineView = { start: 0, pxPerSecond: 1 };

	if ( ready ) {

		view = resolveView( viewState, width, props.duration );

	}

	const viewRef = useRef( view );
	viewRef.current = view;

	// 帯の位置は幅から計算するので、描画の前に幅を測る
	useLayoutEffect( () => {

		const root = rootRef.current!;

		setWidth( root.clientWidth );

		const observer = new ResizeObserver( () => {

			setWidth( root.clientWidth );

		} );

		observer.observe( root );

		return () => {

			observer.disconnect();

		};

	}, [] );

	// React の onWheel は passive で preventDefault できないので、ページのスクロール・ズームを止めるため直接購読する
	useEffect( () => {

		const root = rootRef.current!;

		const onWheel = ( e: WheelEvent ) => {

			e.preventDefault();

			const widthPx = widthRef.current;
			const duration = propsRef.current.duration;

			if ( widthPx <= 0 || duration <= 0 ) return;

			const dx = wheelDeltaToPx( e.deltaX, e.deltaMode, widthPx );
			const dy = wheelDeltaToPx( e.deltaY, e.deltaMode, widthPx );

			// Shift＋縦ホイールと横スクロールは移動。ブラウザによっては Shift で縦の量を deltaX に入れ替えて届く
			if ( e.shiftKey || Math.abs( dx ) > Math.abs( dy ) ) {

				let panPx = dx;

				if ( panPx === 0 ) panPx = dy;

				setViewState( ( prev ) => panView( resolveView( prev, widthPx, duration ), panPx, duration, widthPx ) );

				return;

			}

			let rate = WHEEL_ZOOM_RATE;

			if ( e.ctrlKey ) rate = PINCH_ZOOM_RATE;

			const factor = Math.exp( - dy * rate );
			const pivotX = e.clientX - root.getBoundingClientRect().left;

			setViewState( ( prev ) => zoomView( resolveView( prev, widthPx, duration ), pivotX, factor, duration, widthPx ) );

		};

		root.addEventListener( "wheel", onWheel, { passive: false } );

		return () => {

			root.removeEventListener( "wheel", onWheel );

		};

	}, [] );

	/*-------------------------------
		Seek
	-------------------------------*/

	// ポインタの X を 0 から全体の長さまでの時刻にする
	const timeAt = ( clientX: number ) => {

		const rect = rootRef.current!.getBoundingClientRect();
		const time = xToTime( clientX - rect.left, viewRef.current );

		return Math.min( propsRef.current.duration, Math.max( 0, time ) );

	};

	const onRulerPointerDown = ( e: ReactPointerEvent<HTMLDivElement> ) => {

		if ( ! ready || e.button !== 0 ) return;

		e.preventDefault();

		const startX = e.clientX;

		props.onSeek( timeAt( startX ) );

		trackPointerDrag( e, {
			onMove: ( dx ) => {

				propsRef.current.onSeek( timeAt( startX + dx ) );

			},
			onEnd: () => {},
		} );

	};

	/*-------------------------------
		Select / Drag
	-------------------------------*/

	const onTracksPointerDown = () => {

		if ( props.selectedClipId === undefined ) return;

		props.onSelectClip( undefined );

	};

	// 帯を押すと選び、そのままドラッグで動かす・伸ばす。範囲は押した時点の帯から毎回計算し直す
	const onClipPointerDown = ( e: ReactPointerEvent<HTMLDivElement>, track: ClipTimelineTrack, clip: ClipTimelineClip, mode: ClipDragMode ) => {

		// 何もないところを押したときの選び外しへ伝えない
		e.stopPropagation();

		if ( e.button !== 0 ) return;

		e.preventDefault();

		if ( props.selectedClipId !== clip.id ) props.onSelectClip( clip.id );

		// 動かせない帯は選ぶだけにする
		if ( mode === "move" && clip.movable === false ) return;

		const original: ClipRange = { start: clip.start, length: clip.length };

		const context: ClipDragContext = {
			bounds: clipBounds( track.clips, clip.id, props.duration ),
			snapCandidates: clipSnapCandidates( props.tracks, clip.id, props.currentTime ),
			pxPerSecond: view.pxPerSecond,
			snapThresholdPx: SNAP_THRESHOLD_PX,
			minLengthPx: MIN_CLIP_LENGTH_PX,
		};

		let last = original;

		const change = ( range: ClipRange ) => {

			if ( range.start === last.start && range.length === last.length ) return;

			last = range;

			propsRef.current.onChangeClip( track.id, clip.id, range );

		};

		trackPointerDrag( e, {
			onMove: ( dx ) => {

				change( dragClip( mode, original, dx / context.pxPerSecond, context ) );

			},
			onEnd: () => {},
			onCancel: () => {

				change( original );

			},
		} );

	};

	/*-------------------------------
		Render
	-------------------------------*/

	const trackElms: ReactNode[] = [];

	// 名前の列。目盛りの段のぶん、先頭を空ける
	const labelElms: ReactNode[] = [ <div key="ruler" className={style.labels_ruler} /> ];

	for ( const track of props.tracks ) {

		const labelStyle = { "--indent": `${( track.indent ?? 0 ) * LABEL_INDENT_PX}px` } as CSSProperties;

		labelElms.push( <div key={track.id} className={style.labels_item} style={labelStyle} title={track.label}>{track.label}</div> );

		const clipElms: ReactNode[] = [];

		for ( const clip of track.clips ) {

			if ( ! ready ) break;

			// 表示範囲の外の帯は描かない
			const left = timeToX( clip.start, view );
			const right = timeToX( clip.start + clip.length, view );

			if ( right < 0 || left > width ) continue;

			const onPointerDown = ( e: ReactPointerEvent<HTMLDivElement>, mode: ClipDragMode ) => {

				onClipPointerDown( e, track, clip, mode );

			};

			clipElms.push( <ClipItem key={clip.id} clip={clip} view={view} selected={clip.id === props.selectedClipId} onPointerDown={onPointerDown} /> );

		}

		trackElms.push( <div key={track.id} className={style.track}>{clipElms}</div> );

	}

	let rulerElm: ReactNode = null;
	let playheadElm: ReactNode = null;

	if ( ready ) {

		rulerElm = <RulerTicks view={view} width={width} />;

		const playheadX = timeToX( props.currentTime, view );

		if ( playheadX >= 0 && playheadX <= width ) {

			const playheadStyle = { "--x": `${playheadX}px` } as CSSProperties;

			playheadElm = <div className={style.playhead} style={playheadStyle} />;

		}

	}

	const timelineElm = <div ref={rootRef} className={style.timeline}>
		<div className={style.ruler} onPointerDown={onRulerPointerDown}>
			{rulerElm}
		</div>
		<div className={style.tracks} onPointerDown={onTracksPointerDown}>
			{trackElms}
		</div>
		{playheadElm}
	</div>;

	if ( props.labelWidth === undefined ) return timelineElm;

	const labelsStyle = { "--label-width": `${props.labelWidth}px` } as CSSProperties;

	return <div className={style.withLabels}>
		<div className={style.labels} style={labelsStyle}>{labelElms}</div>
		{timelineElm}
	</div>;

};
