import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

import { trackPointerDrag } from '../../../lib/pointerDrag';
import { markerAt, ratioToTime, timeToRatio, type ScrubberMarker } from '../../../lib/scrubber';
import { findSnapTarget } from '../../../lib/snap';
import { formatTimecode } from '../../../lib/timecode';

import style from './index.module.scss';

export type { ScrubberMarker };

type Props = {
	// 再生位置（秒）
	value: number;
	// 全体の長さ（秒）
	duration: number;
	onChange: ( time: number ) => void;
	// 区切り。区切りから次の区切りまでを、その label の区間とする
	markers?: ScrubberMarker[];
	// 押してから離すまでを undo 1回にまとめるため。押した時点で値が変わるので、ドラッグしなくても押した時点で呼ぶ
	onDragStart?: () => void;
	// 離したとき（pointercancel での打ち切りを含む）
	onDragEnd?: () => void;
};

// 区切りに吸い付く距離（画面上の px）
const SNAP_THRESHOLD_PX = 6;

// 再生位置のバー。押した位置へ合わせ、そのままドラッグで動かす。ホバーしている間はポインタの上にその位置の区間の名前と時刻を出す
export const Scrubber = ( props: Props ) => {

	const lineRef = useRef<HTMLDivElement>( null );

	// ホバーしている位置の時刻。ホバーしていなければ null
	const [ hoverTime, setHoverTime ] = useState<number | null>( null );

	// ドラッグ中はホバーの位置をドラッグ側（吸い付いた位置）で決めるので、pointermove から上書きしない
	const draggingRef = useRef( false );

	// ドラッグは押した時点から描画をまたいで続くので、props は ref で最新を引く
	const propsRef = useRef( props );
	propsRef.current = props;

	const markers = props.markers ?? [];

	// ポインタの X をバーの上の時刻にする
	const timeAt = ( clientX: number ) => {

		const rect = lineRef.current!.getBoundingClientRect();

		return ratioToTime( ( clientX - rect.left ) / rect.width, propsRef.current.duration );

	};

	// ポインタの X を時刻にし、画面上で SNAP_THRESHOLD_PX 以内の区切りがあれば吸い付かせる
	const snappedTimeAt = ( clientX: number ) => {

		const current = propsRef.current;
		const time = timeAt( clientX );

		if ( current.duration <= 0 ) return time;

		const rect = lineRef.current!.getBoundingClientRect();
		const pxPerSecond = rect.width / current.duration;

		const markerTimes: number[] = [];

		for ( const marker of current.markers ?? [] ) {

			markerTimes.push( marker.time );

		}

		return findSnapTarget( time, markerTimes, pxPerSecond, SNAP_THRESHOLD_PX ) ?? time;

	};

	const change = ( time: number ) => {

		const current = propsRef.current;

		if ( time !== current.value ) current.onChange( time );

	};

	const onPointerDown = ( e: ReactPointerEvent<HTMLDivElement> ) => {

		if ( e.button !== 0 ) return;

		e.preventDefault();

		const startX = e.clientX;

		draggingRef.current = true;

		if ( props.onDragStart ) props.onDragStart();

		const startTime = snappedTimeAt( startX );

		change( startTime );
		setHoverTime( startTime );

		trackPointerDrag( e, {
			onMove: ( dx ) => {

				const time = snappedTimeAt( startX + dx );

				change( time );
				setHoverTime( time );

			},
			onEnd: ( _dragged, endEvent ) => {

				draggingRef.current = false;

				// 離した位置がバーの外なら札を消す。pointerleave はドラッグ中に届いて見送っているため
				const line = lineRef.current;

				if ( line ) {

					const rect = line.getBoundingClientRect();
					const inside = endEvent.clientX >= rect.left && endEvent.clientX <= rect.right;

					if ( ! inside || endEvent.type === "pointercancel" ) setHoverTime( null );

				}

				const onDragEnd = propsRef.current.onDragEnd;

				if ( onDragEnd ) onDragEnd();

			},
		} );

	};

	const onPointerMove = ( e: ReactPointerEvent<HTMLDivElement> ) => {

		if ( draggingRef.current ) return;

		setHoverTime( timeAt( e.clientX ) );

	};

	const onPointerLeave = () => {

		if ( draggingRef.current ) return;

		setHoverTime( null );

	};

	/*-------------------------------
		Render
	-------------------------------*/

	const markerElms: ReactNode[] = [];

	for ( let i = 0; i < markers.length; i ++ ) {

		const markerStyle = { "--position": `${timeToRatio( markers[ i ].time, props.duration ) * 100}%` } as CSSProperties;

		markerElms.push( <div key={i} className={style.track_marker} style={markerStyle} /> );

	}

	let tooltipElm: ReactNode = null;

	if ( hoverTime !== null ) {

		const tooltipStyle = { "--position": `${timeToRatio( hoverTime, props.duration ) * 100}%` } as CSSProperties;

		// 最初の区切りより前は区間が無いので時刻だけを出す
		const marker = markerAt( markers, hoverTime );
		let labelElm: ReactNode = null;

		if ( marker ) {

			labelElm = <span className={style.tooltip_label}>{marker.label}</span>;

		}

		tooltipElm = <div className={style.tooltip} style={tooltipStyle}>
			{labelElm}
			<span className={style.tooltip_time}>{formatTimecode( hoverTime )}</span>
		</div>;

	}

	const valueStyle = { "--position": `${timeToRatio( props.value, props.duration ) * 100}%` } as CSSProperties;

	return <div
		className={style.track}
		role="slider"
		aria-valuenow={props.value}
		aria-valuemin={0}
		aria-valuemax={props.duration}
		aria-valuetext={formatTimecode( props.value )}
		onPointerDown={onPointerDown}
		onPointerMove={onPointerMove}
		onPointerLeave={onPointerLeave}
	>
		<div ref={lineRef} className={style.track_line}>
			{markerElms}
			<div className={style.track_value} style={valueStyle} />
		</div>
		{tooltipElm}
	</div>;

};
