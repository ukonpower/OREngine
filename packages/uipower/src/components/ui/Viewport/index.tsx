import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { trackPointerDrag } from '../../../lib/pointerDrag';
import {
	contentRectToScreen,
	contentToScreen,
	findPathAt,
	findPointAt,
	fitView,
	hitTestBoxes,
	pinchView,
	resizeRectByHandle,
	screenToContent,
	stepViewportScale,
	wheelGesture,
	wheelZoomFactor,
	zoomViewAt,
} from '../../../lib/viewportTransform';
import { MinusIcon } from '../MinusIcon';
import { PlusIcon } from '../PlusIcon';

import style from './index.module.scss';

import type { ViewportHandle, ViewportPoint, ViewportRect, ViewportView } from '../../../lib/viewportTransform';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';

/*-------------------------------
	Types
-------------------------------*/

// Viewport の上に重ねる範囲の枠 1 つ分。座標は中身の座標（画像ならピクセル）
export type OverlayBox = {
	id: string;
	x: number;
	y: number;
	width: number;
	height: number;
	label?: string;
};

// Viewport の上に重ねる折れ線・多角形 1 つ分。座標は中身の座標。線の太さは拡大率によらない
export type OverlayPath = {
	id: string;
	points: { x: number; y: number }[];
	// 終点から始点へ線を引いて閉じる。閉じた形は中を押しても選べる
	closed?: boolean;
	// 線の種類。既定は実線
	line?: "solid" | "dashed";
	// 塗りの色（CSS の色。var(--or-*) も書ける）。閉じていなくても、始点と終点を結んだ形を塗る
	fill?: string;
};

// Viewport の上に重ねる、掴んで動かせる点 1 つ分。座標は中身の座標。見た目の大きさは拡大率によらない
export type OverlayPoint = {
	id: string;
	x: number;
	y: number;
	// subtle は小さく薄く描く。辺の中点のように、押すと点が増える場所に使う
	variant?: "default" | "subtle";
};

type ViewportProps = {
	// 中身の大きさ（中身の座標の単位）
	contentWidth: number;
	contentHeight: number;
	// 中身を描く。ctx は中身の座標に合わせて変換済みで渡す。描き直しの判定に使うので、使う側は useCallback で保つ
	draw: ( ctx: CanvasRenderingContext2D ) => void;
	boxes?: OverlayBox[];
	selectedBoxId?: string;
	onSelectBox?: ( id: string | undefined ) => void;
	// 枠を動かした・大きさを変えたときの矩形。丸めや範囲の制限は使う側が行う
	onChangeBox?: ( id: string, rect: { x: number; y: number; width: number; height: number } ) => void;
	// 折れ線・多角形。枠より奥に描く
	paths?: OverlayPath[];
	selectedPathId?: string;
	onSelectPath?: ( id: string | undefined ) => void;
	// 掴んで動かせる点。いちばん手前に描く
	points?: OverlayPoint[];
	selectedPointId?: string;
	onSelectPoint?: ( id: string | undefined ) => void;
	// 点を動かしたあとの位置。離すまで押した点の id で呼ぶ。丸めや範囲の制限は使う側が行う
	onChangePoint?: ( id: string, position: { x: number; y: number } ) => void;
};

// 表示面に重ねるものと、その選び
type ViewportOverlays = {
	boxes: OverlayBox[];
	selectedBoxId: string | undefined;
	paths: OverlayPath[];
	selectedPathId: string | undefined;
	points: OverlayPoint[];
	selectedPointId: string | undefined;
};

// canvas に塗る色と文字。トークン（--or-*）から読む
type ViewportTheme = {
	background: string;
	labelBackground: string;
	labelColor: string;
	labelFont: string;
	labelFontSize: number;
	radius: number;
};

type ViewportSize = {
	width: number;
	height: number;
};

/*-------------------------------
	Constants
-------------------------------*/

const EMPTY_BOXES: OverlayBox[] = [];
const EMPTY_PATHS: OverlayPath[] = [];
const EMPTY_POINTS: OverlayPoint[] = [];

// 初めと「合わせる」で中身の周りに空ける画面上の余白（px）
const FIT_MARGIN = 16;

// つまみの一辺（画面上の px）
const HANDLE_SIZE = 7;

// つまみを掴める範囲の一辺（画面上の px）。見た目より広くして掴みやすくする。タッチは指の大きさに合わせる
const HANDLE_HIT_SIZE_MOUSE = 11;
const HANDLE_HIT_SIZE_TOUCH = 24;

// 点の一辺（画面上の px）。選んだ点は少し大きく、subtle の点は小さな丸にする
const POINT_SIZE = 7;
const POINT_SIZE_SELECTED = 9;
const POINT_RADIUS_SUBTLE = 3;
const POINT_ALPHA_SUBTLE = 0.7;

// 折れ線を掴める幅（画面上の px）
const PATH_HIT_SIZE_MOUSE = 8;
const PATH_HIT_SIZE_TOUCH = 24;

// 折れ線の明るい線の太さ（画面上の px）。選んだものは太くする
const PATH_WIDTH = 1;
const PATH_WIDTH_SELECTED = 2;

// ふだんの枠の点線の間隔（画面上の px）
const BOX_DASH = [ 4, 4 ];

// 枠の二重線。どんな絵の上でも見えるよう、トークンではなく白と黒そのものを使う
const BOX_LIGHT = "#fff";
const BOX_DARK = "#000";

// 名前の札の内側の余白と、枠（つまみ）との間（画面上の px）
const LABEL_PADDING_X = 4;
const LABEL_PADDING_Y = 2;
const LABEL_GAP = 2;

/*-------------------------------
	Theme
-------------------------------*/

// 色のトークンを canvas が受け取れる色へ解決する。color-mix() を含むトークンもブラウザに計算させる
const resolveColor = ( element: HTMLElement, value: string ) => {

	const probe = document.createElement( "span" );
	probe.style.color = value;
	element.appendChild( probe );

	const color = getComputedStyle( probe ).color;
	element.removeChild( probe );

	return color;

};

const resolveColorToken = ( element: HTMLElement, name: string ) => {

	return resolveColor( element, `var(${name})` );

};

const readTheme = ( element: HTMLElement ): ViewportTheme => {

	const computed = getComputedStyle( element );
	const fontSize = parseFloat( computed.getPropertyValue( "--or-font-xs" ) ) || 10;
	const radius = parseFloat( computed.getPropertyValue( "--or-radius" ) ) || 0;

	return {
		background: resolveColorToken( element, "--or-surface-sunken" ),
		labelBackground: resolveColorToken( element, "--or-bg-float" ),
		labelColor: resolveColorToken( element, "--or-fg-strong" ),
		labelFont: `${fontSize}px ${computed.fontFamily}`,
		labelFontSize: fontSize,
		radius,
	};

};

/*-------------------------------
	Draw
-------------------------------*/

// 画面の矩形を、線が画素の境目に乗るよう整数へ丸めた上下左右
const snapRect = ( rect: ViewportRect ) => {

	return {
		left: Math.round( rect.x ),
		top: Math.round( rect.y ),
		right: Math.round( rect.x + rect.width ),
		bottom: Math.round( rect.y + rect.height ),
	};

};

// 枠の二重線。白（1px）は枠の内側の画素に、黒（1px）はその外側の画素に引く
const drawBoxFrame = ( ctx: CanvasRenderingContext2D, rect: ViewportRect, dashed: boolean ) => {

	const edge = snapRect( rect );
	const width = edge.right - edge.left;
	const height = edge.bottom - edge.top;

	let dash: number[] = [];

	if ( dashed ) {

		dash = BOX_DASH;

	}

	ctx.lineWidth = 1;
	ctx.setLineDash( dash );

	ctx.strokeStyle = BOX_DARK;
	ctx.strokeRect( edge.left - 0.5, edge.top - 0.5, width + 1, height + 1 );

	ctx.strokeStyle = BOX_LIGHT;
	ctx.strokeRect( edge.left + 0.5, edge.top + 0.5, Math.max( 0, width - 1 ), Math.max( 0, height - 1 ) );

	ctx.setLineDash( [] );

};

// 四隅のつまみ。白の線の画素を中心にした正方形を、黒の縁取りで描く
const drawHandles = ( ctx: CanvasRenderingContext2D, rect: ViewportRect ) => {

	const edge = snapRect( rect );
	const half = Math.floor( HANDLE_SIZE / 2 );

	// 白の線が乗っている画素（右・下の辺は内側の 1 画素手前）
	const columns = [ edge.left, edge.right - 1 ];
	const rows = [ edge.top, edge.bottom - 1 ];

	for ( const column of columns ) {

		for ( const row of rows ) {

			const x = column - half;
			const y = row - half;

			ctx.fillStyle = BOX_LIGHT;
			ctx.fillRect( x, y, HANDLE_SIZE, HANDLE_SIZE );

			ctx.strokeStyle = BOX_DARK;
			ctx.lineWidth = 1;
			ctx.strokeRect( x + 0.5, y + 0.5, HANDLE_SIZE - 1, HANDLE_SIZE - 1 );

		}

	}

};

// 名前の札。枠の左上の外側、左上のつまみより上に置く
const drawLabel = ( ctx: CanvasRenderingContext2D, rect: ViewportRect, label: string, theme: ViewportTheme ) => {

	const edge = snapRect( rect );

	ctx.font = theme.labelFont;
	ctx.textBaseline = "middle";

	const textWidth = ctx.measureText( label ).width;
	const tagWidth = Math.ceil( textWidth + LABEL_PADDING_X * 2 );
	const tagHeight = Math.ceil( theme.labelFontSize + LABEL_PADDING_Y * 2 );

	// 黒の線の外側の左端に揃える
	const tagX = edge.left - 1;
	const tagY = edge.top - Math.floor( HANDLE_SIZE / 2 ) - LABEL_GAP - tagHeight;

	ctx.fillStyle = theme.labelBackground;
	ctx.beginPath();
	ctx.roundRect( tagX, tagY, tagWidth, tagHeight, theme.radius );
	ctx.fill();

	ctx.fillStyle = theme.labelColor;
	ctx.fillText( label, tagX + LABEL_PADDING_X, tagY + tagHeight / 2 );

};

// 折れ線・多角形。塗りの上に、枠と同じ白と黒の二重線を引く
const drawPath = ( ctx: CanvasRenderingContext2D, view: ViewportView, path: OverlayPath, selected: boolean, fillColor: string | undefined ) => {

	if ( path.points.length < 2 ) return;

	ctx.beginPath();

	for ( let i = 0; i < path.points.length; i ++ ) {

		const screen = contentToScreen( view, path.points[ i ] );

		if ( i === 0 ) {

			ctx.moveTo( screen.x, screen.y );
			continue;

		}

		ctx.lineTo( screen.x, screen.y );

	}

	if ( path.closed ) {

		ctx.closePath();

	}

	if ( fillColor !== undefined ) {

		ctx.fillStyle = fillColor;
		ctx.fill();

	}

	let lightWidth = PATH_WIDTH;

	if ( selected ) {

		lightWidth = PATH_WIDTH_SELECTED;

	}

	let dash: number[] = [];

	if ( path.line === "dashed" ) {

		dash = BOX_DASH;

	}

	ctx.lineJoin = "round";
	ctx.setLineDash( dash );

	// 黒を明るい線より両側に 1px ずつ太く引いて縁取りにする
	ctx.strokeStyle = BOX_DARK;
	ctx.lineWidth = lightWidth + 2;
	ctx.stroke();

	ctx.strokeStyle = BOX_LIGHT;
	ctx.lineWidth = lightWidth;
	ctx.stroke();

	ctx.setLineDash( [] );

};

// 掴める点。ふだんは白地に黒の縁、選んだ点は色を入れ替えて大きくする
const drawPoint = ( ctx: CanvasRenderingContext2D, view: ViewportView, point: OverlayPoint, selected: boolean ) => {

	const screen = contentToScreen( view, point );
	const centerX = Math.round( screen.x );
	const centerY = Math.round( screen.y );

	ctx.lineWidth = 1;

	if ( point.variant === "subtle" && ! selected ) {

		ctx.globalAlpha = POINT_ALPHA_SUBTLE;
		ctx.beginPath();
		ctx.arc( centerX + 0.5, centerY + 0.5, POINT_RADIUS_SUBTLE, 0, Math.PI * 2 );
		ctx.fillStyle = BOX_LIGHT;
		ctx.fill();
		ctx.strokeStyle = BOX_DARK;
		ctx.stroke();
		ctx.globalAlpha = 1;

		return;

	}

	let pointSize = POINT_SIZE;
	let fill = BOX_LIGHT;
	let stroke = BOX_DARK;

	if ( selected ) {

		pointSize = POINT_SIZE_SELECTED;
		fill = BOX_DARK;
		stroke = BOX_LIGHT;

	}

	const x = centerX - Math.floor( pointSize / 2 );
	const y = centerY - Math.floor( pointSize / 2 );

	ctx.fillStyle = fill;
	ctx.fillRect( x, y, pointSize, pointSize );

	ctx.strokeStyle = stroke;
	ctx.strokeRect( x + 0.5, y + 0.5, pointSize - 1, pointSize - 1 );

	if ( ! selected ) return;

	// 明るい絵の上でも白の縁が見えるよう、選んだ点は外側にもう 1 本黒を引く
	ctx.strokeStyle = BOX_DARK;
	ctx.strokeRect( x - 0.5, y - 0.5, pointSize + 1, pointSize + 1 );

};

// 枠。選んだ枠はほかの枠より手前に、つまみと名前の札を付けて描く
const drawBoxes = ( ctx: CanvasRenderingContext2D, view: ViewportView, theme: ViewportTheme, boxes: OverlayBox[], selectedBoxId: string | undefined ) => {

	let selectedBox: OverlayBox | undefined = undefined;

	for ( const box of boxes ) {

		if ( box.id === selectedBoxId ) {

			selectedBox = box;
			continue;

		}

		drawBoxFrame( ctx, contentRectToScreen( view, box ), true );

	}

	if ( selectedBox === undefined ) return;

	const selectedRect = contentRectToScreen( view, selectedBox );

	drawBoxFrame( ctx, selectedRect, false );
	drawHandles( ctx, selectedRect );

	if ( selectedBox.label ) {

		drawLabel( ctx, selectedRect, selectedBox.label, theme );

	}

};

// 表示面の 1 回分の描画。地・中身・折れ線・枠・点の順に重ねる
const drawViewport = ( canvas: HTMLCanvasElement, size: ViewportSize, view: ViewportView, theme: ViewportTheme, draw: ( ctx: CanvasRenderingContext2D ) => void, overlays: ViewportOverlays, resolveFill: ( color: string ) => string ) => {

	const pixelRatio = window.devicePixelRatio || 1;
	const canvasWidth = Math.round( size.width * pixelRatio );
	const canvasHeight = Math.round( size.height * pixelRatio );

	// 大きさを代入すると中身が消えるので、変わったときだけ代入する
	if ( canvas.width !== canvasWidth ) canvas.width = canvasWidth;
	if ( canvas.height !== canvasHeight ) canvas.height = canvasHeight;

	const ctx = canvas.getContext( "2d" );

	if ( ! ctx ) return;

	ctx.setTransform( 1, 0, 0, 1, 0, 0 );
	ctx.fillStyle = theme.background;
	ctx.fillRect( 0, 0, canvasWidth, canvasHeight );

	// 中身は中身の座標で描けるよう、拡大率・表示位置・画素の比を掛けた変換で渡す
	ctx.save();
	ctx.setTransform( pixelRatio * view.scale, 0, 0, pixelRatio * view.scale, pixelRatio * view.x, pixelRatio * view.y );
	draw( ctx );
	ctx.restore();

	// 重ねるものは画面の座標（CSS px）で描き、線の太さ・つまみ・札を拡大率によらず一定にする
	ctx.setTransform( pixelRatio, 0, 0, pixelRatio, 0, 0 );

	for ( const path of overlays.paths ) {

		let fillColor: string | undefined = undefined;

		if ( path.fill !== undefined ) {

			fillColor = resolveFill( path.fill );

		}

		drawPath( ctx, view, path, path.id === overlays.selectedPathId, fillColor );

	}

	drawBoxes( ctx, view, theme, overlays.boxes, overlays.selectedBoxId );

	for ( const point of overlays.points ) {

		drawPoint( ctx, view, point, point.id === overlays.selectedPointId );

	}

};

/*-------------------------------
	Pointer
-------------------------------*/

// ポインタの位置を、表示面の左上を原点とする座標へ
const localPoint = ( element: HTMLElement, clientX: number, clientY: number ): ViewportPoint => {

	const rect = element.getBoundingClientRect();

	return {
		x: clientX - rect.left,
		y: clientY - rect.top,
	};

};

const handleHitSize = ( pointerType: string ) => {

	if ( pointerType === "touch" ) return HANDLE_HIT_SIZE_TOUCH;

	return HANDLE_HIT_SIZE_MOUSE;

};

const pathHitSize = ( pointerType: string ) => {

	if ( pointerType === "touch" ) return PATH_HIT_SIZE_TOUCH;

	return PATH_HIT_SIZE_MOUSE;

};

const handleCursor = ( handle: ViewportHandle ) => {

	if ( handle === "nw" || handle === "se" ) return "nwse-resize";

	return "nesw-resize";

};

// Space を文字の入力に使う要素か。そこでは Space を移動の操作に取らない
const isTextInput = ( target: EventTarget | null ) => {

	if ( ! ( target instanceof HTMLElement ) ) return false;

	if ( target.isContentEditable ) return true;

	const tagName = target.tagName;

	return tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT";

};

// 2 本の指の中点と距離
const measurePinch = ( touches: Map<number, ViewportPoint> ) => {

	const points = Array.from( touches.values() );
	const a = points[ 0 ];
	const b = points[ 1 ];

	return {
		center: { x: ( a.x + b.x ) / 2, y: ( a.y + b.y ) / 2 },
		distance: Math.hypot( a.x - b.x, a.y - b.y ),
	};

};

type PinchState = {
	startView: ViewportView;
	startCenter: ViewportPoint;
	startDistance: number;
};

/*-------------------------------
	Viewport
-------------------------------*/

// 拡大縮小・移動ができる表示面。中身と、重ねる枠（OverlayBox）・折れ線（OverlayPath）・点（OverlayPoint）を 1 枚の canvas に描き、選んで動かせる
export const Viewport = ( props: ViewportProps ) => {

	const containerRef = useRef<HTMLDivElement>( null );
	const canvasRef = useRef<HTMLCanvasElement>( null );

	// ドラッグ中・イベントの中から最新の props を読む
	const propsRef = useRef( props );
	propsRef.current = props;

	const [ size, setSize ] = useState<ViewportSize>( { width: 0, height: 0 } );
	const [ theme, setTheme ] = useState<ViewportTheme | null>( null );

	// 表示の拡大率・位置。大きさが分かって中身を収めるまでは null
	const [ view, setView ] = useState<ViewportView | null>( null );
	const viewRef = useRef<ViewportView | null>( null );

	const [ hoverCursor, setHoverCursor ] = useState( "default" );
	const [ spaceHeld, setSpaceHeld ] = useState( false );
	const [ panning, setPanning ] = useState( false );
	const spaceHeldRef = useRef( false );
	const hoveredRef = useRef( false );

	// 押している指（pointerId → 表示面の座標）と、2 本指で拡大縮小している間の始めの状態
	const touchesRef = useRef( new Map<number, ViewportPoint>() );
	const pinchRef = useRef<PinchState | null>( null );

	// 枠・点のドラッグを打ち切って元の位置へ戻す。2 本目の指が触れてピンチに移るときに呼ぶ
	const abortOverlayDragRef = useRef<( () => void ) | null>( null );

	// 塗りの色（CSS の色）を canvas が受け取れる色へ解決した結果
	const fillColorsRef = useRef( new Map<string, string>() );

	// 続けて届くイベント（ホイールなど）が描き直しを待たずに最新の表示を読めるよう、ref も同時に更新する
	const applyView = useCallback( ( next: ViewportView ) => {

		viewRef.current = next;
		setView( next );

	}, [] );

	/*-------------------------------
		大きさ・トークン
	-------------------------------*/

	useLayoutEffect( () => {

		const container = containerRef.current;

		if ( ! container ) return;

		setTheme( readTheme( container ) );

		const observer = new ResizeObserver( () => {

			setSize( { width: container.clientWidth, height: container.clientHeight } );

		} );

		observer.observe( container );

		return () => {

			observer.disconnect();

		};

	}, [] );

	// 初めと中身の大きさが変わったときに、中身全体が収まる表示にする
	const fittedContentRef = useRef<ViewportSize | null>( null );

	useLayoutEffect( () => {

		if ( size.width === 0 || size.height === 0 ) return;

		const fitted = fittedContentRef.current;

		if ( fitted && fitted.width === props.contentWidth && fitted.height === props.contentHeight ) return;

		fittedContentRef.current = { width: props.contentWidth, height: props.contentHeight };
		applyView( fitView( props.contentWidth, props.contentHeight, size.width, size.height, FIT_MARGIN ) );

	}, [ size, props.contentWidth, props.contentHeight, applyView ] );

	/*-------------------------------
		描画
	-------------------------------*/

	const boxes = props.boxes ?? EMPTY_BOXES;
	const paths = props.paths ?? EMPTY_PATHS;
	const points = props.points ?? EMPTY_POINTS;

	useLayoutEffect( () => {

		const canvas = canvasRef.current;
		const container = containerRef.current;

		if ( ! canvas || ! container || ! view || ! theme ) return;

		const resolveFill = ( color: string ) => {

			const fillColors = fillColorsRef.current;
			const cached = fillColors.get( color );

			if ( cached !== undefined ) return cached;

			const resolved = resolveColor( container, color );
			fillColors.set( color, resolved );

			return resolved;

		};

		const overlays: ViewportOverlays = {
			boxes,
			selectedBoxId: props.selectedBoxId,
			paths,
			selectedPathId: props.selectedPathId,
			points,
			selectedPointId: props.selectedPointId,
		};

		drawViewport( canvas, size, view, theme, props.draw, overlays, resolveFill );

	}, [ size, view, theme, props.draw, boxes, props.selectedBoxId, paths, props.selectedPathId, points, props.selectedPointId ] );

	/*-------------------------------
		ホイール
	-------------------------------*/

	// React の onWheel は passive で preventDefault できないので、ページのスクロール・ズームを止めるため直接購読する
	useEffect( () => {

		const canvas = canvasRef.current;

		if ( ! canvas ) return;

		const onWheel = ( e: WheelEvent ) => {

			const current = viewRef.current;

			if ( ! current ) return;

			e.preventDefault();

			if ( wheelGesture( e ) === "zoom" ) {

				const point = localPoint( canvas, e.clientX, e.clientY );
				const nextScale = current.scale * wheelZoomFactor( e );

				applyView( zoomViewAt( current, point, nextScale ) );

				return;

			}

			applyView( { scale: current.scale, x: current.x - e.deltaX, y: current.y - e.deltaY } );

		};

		canvas.addEventListener( "wheel", onWheel, { passive: false } );

		return () => {

			canvas.removeEventListener( "wheel", onWheel );

		};

	}, [ applyView ] );

	/*-------------------------------
		Space キー
	-------------------------------*/

	useEffect( () => {

		const setHeld = ( held: boolean ) => {

			spaceHeldRef.current = held;
			setSpaceHeld( held );

		};

		const onKeyDown = ( e: KeyboardEvent ) => {

			if ( e.code !== "Space" ) return;

			// 表示面の上にポインタがあるときだけ取る。ほかの場所の Space（ボタンの押下・ページのスクロール）を奪わない
			if ( ! hoveredRef.current || isTextInput( e.target ) ) return;

			e.preventDefault();

			if ( ! spaceHeldRef.current ) setHeld( true );

		};

		const onKeyUp = ( e: KeyboardEvent ) => {

			if ( e.code !== "Space" ) return;

			if ( spaceHeldRef.current ) setHeld( false );

		};

		// 押したままウィンドウを離れると keyup が届かない
		const onBlur = () => {

			if ( spaceHeldRef.current ) setHeld( false );

		};

		window.addEventListener( "keydown", onKeyDown );
		window.addEventListener( "keyup", onKeyUp );
		window.addEventListener( "blur", onBlur );

		return () => {

			window.removeEventListener( "keydown", onKeyDown );
			window.removeEventListener( "keyup", onKeyUp );
			window.removeEventListener( "blur", onBlur );

		};

	}, [] );

	/*-------------------------------
		タッチのピンチ
	-------------------------------*/

	const startPinch = useCallback( () => {

		const current = viewRef.current;

		if ( ! current ) return;

		// 1 本目の指で始めた枠・点のドラッグは取り消して、拡大縮小だけにする
		const abortOverlayDrag = abortOverlayDragRef.current;

		if ( abortOverlayDrag ) abortOverlayDrag();

		const pinch = measurePinch( touchesRef.current );

		pinchRef.current = {
			startView: current,
			startCenter: pinch.center,
			startDistance: pinch.distance,
		};

	}, [] );

	// 指の動きは表示面の外へ出ても追う
	useEffect( () => {

		const onMove = ( e: PointerEvent ) => {

			const touches = touchesRef.current;
			const canvas = canvasRef.current;

			if ( ! touches.has( e.pointerId ) || ! canvas ) return;

			touches.set( e.pointerId, localPoint( canvas, e.clientX, e.clientY ) );

			const pinch = pinchRef.current;

			if ( ! pinch || touches.size < 2 ) return;

			const measured = measurePinch( touches );

			applyView( pinchView( pinch.startView, pinch.startCenter, pinch.startDistance, measured.center, measured.distance ) );

		};

		const onUp = ( e: PointerEvent ) => {

			const touches = touchesRef.current;

			if ( ! touches.delete( e.pointerId ) ) return;

			pinchRef.current = null;

			// 3 本以上から 1 本離したときは、残りの 2 本で始め直す
			if ( touches.size >= 2 ) startPinch();

		};

		window.addEventListener( "pointermove", onMove );
		window.addEventListener( "pointerup", onUp );
		window.addEventListener( "pointercancel", onUp );

		return () => {

			window.removeEventListener( "pointermove", onMove );
			window.removeEventListener( "pointerup", onUp );
			window.removeEventListener( "pointercancel", onUp );

		};

	}, [ applyView, startPinch ] );

	/*-------------------------------
		ドラッグ
	-------------------------------*/

	// 中ボタン・Space を押しながらのドラッグで表示を動かす
	const startPan = ( e: ReactPointerEvent<HTMLCanvasElement> ) => {

		const startView = viewRef.current;

		if ( ! startView ) return;

		setPanning( true );

		trackPointerDrag( e, {
			onMove: ( dx, dy ) => {

				applyView( { scale: startView.scale, x: startView.x + dx, y: startView.y + dy } );

			},
			onEnd: () => {

				setPanning( false );

			},
		} );

	};

	// 枠の中のドラッグで移動、つまみのドラッグで大きさを変える
	const startBoxDrag = ( e: ReactPointerEvent<HTMLCanvasElement>, box: OverlayBox, handle: ViewportHandle | undefined, scale: number ) => {

		const startRect = { x: box.x, y: box.y, width: box.width, height: box.height };
		let aborted = false;

		const change = ( rect: ViewportRect ) => {

			const onChangeBox = propsRef.current.onChangeBox;

			if ( onChangeBox ) onChangeBox( box.id, rect );

		};

		abortOverlayDragRef.current = () => {

			if ( aborted ) return;

			aborted = true;
			change( startRect );

		};

		trackPointerDrag( e, {
			onMove: ( dx, dy ) => {

				if ( aborted ) return;

				// 画面上のずれを中身の単位へ直す
				const contentDx = dx / scale;
				const contentDy = dy / scale;

				if ( handle !== undefined ) {

					change( resizeRectByHandle( startRect, handle, contentDx, contentDy ) );

					return;

				}

				change( { x: startRect.x + contentDx, y: startRect.y + contentDy, width: startRect.width, height: startRect.height } );

			},
			onEnd: () => {

				abortOverlayDragRef.current = null;

			},
			// 右クリック・Esc で元の矩形へ戻す
			onCancel: () => {

				abortOverlayDragRef.current = null;

				if ( ! aborted ) change( startRect );

			},
		} );

	};

	// 点のドラッグで位置を動かす
	const startPointDrag = ( e: ReactPointerEvent<HTMLCanvasElement>, point: OverlayPoint, scale: number ) => {

		const startPosition = { x: point.x, y: point.y };
		let aborted = false;

		// 押した点が使う側で別の点に置き換わっても、離すまで押した点の id で知らせる
		const change = ( position: ViewportPoint ) => {

			const onChangePoint = propsRef.current.onChangePoint;

			if ( onChangePoint ) onChangePoint( point.id, position );

		};

		abortOverlayDragRef.current = () => {

			if ( aborted ) return;

			aborted = true;
			change( startPosition );

		};

		trackPointerDrag( e, {
			onMove: ( dx, dy ) => {

				if ( aborted ) return;

				// 画面上のずれを中身の単位へ直す
				change( { x: startPosition.x + dx / scale, y: startPosition.y + dy / scale } );

			},
			onEnd: () => {

				abortOverlayDragRef.current = null;

			},
			// 右クリック・Esc で元の位置へ戻す
			onCancel: () => {

				abortOverlayDragRef.current = null;

				if ( ! aborted ) change( startPosition );

			},
		} );

	};

	// 点を押したとき。選んで、動かせるならドラッグを始める
	const pressPoint = ( e: ReactPointerEvent<HTMLCanvasElement>, id: string, scale: number ) => {

		const current = propsRef.current;

		// 選びの通知で使う側が点の並びを変えても始めの位置が残るよう、通知の前に押した点を取っておく
		let pressed: OverlayPoint | undefined = undefined;

		for ( const candidate of current.points ?? EMPTY_POINTS ) {

			if ( candidate.id === id ) pressed = candidate;

		}

		if ( id !== current.selectedPointId && current.onSelectPoint ) current.onSelectPoint( id );

		if ( pressed === undefined || ! current.onChangePoint ) return;

		startPointDrag( e, pressed, scale );

	};

	// 枠を押したとき。選んで、動かせるならドラッグを始める
	const pressBox = ( e: ReactPointerEvent<HTMLCanvasElement>, hit: { id: string, handle?: ViewportHandle }, scale: number ) => {

		const current = propsRef.current;

		if ( hit.id !== current.selectedBoxId && current.onSelectBox ) current.onSelectBox( hit.id );

		if ( ! current.onChangeBox ) return;

		let box: OverlayBox | undefined = undefined;

		for ( const candidate of current.boxes ?? EMPTY_BOXES ) {

			if ( candidate.id === hit.id ) box = candidate;

		}

		if ( box === undefined ) return;

		startBoxDrag( e, box, hit.handle, scale );

	};

	// 左ボタン・1 本指で押したとき。手前から点・枠・折れ線の順に調べ、押したものを選ぶ。何もないところを押せば選びをすべて外す
	const pressOverlays = ( e: ReactPointerEvent<HTMLCanvasElement>, point: ViewportPoint ) => {

		const current = propsRef.current;
		const currentView = viewRef.current;

		if ( ! currentView ) return;

		const scale = currentView.scale;
		const contentPoint = screenToContent( currentView, point );

		const pointId = findPointAt( current.points ?? EMPTY_POINTS, contentPoint, scale, handleHitSize( e.pointerType ) );

		if ( pointId !== undefined ) {

			pressPoint( e, pointId, scale );

			return;

		}

		const boxHit = hitTestBoxes( current.boxes ?? EMPTY_BOXES, current.selectedBoxId, contentPoint, scale, handleHitSize( e.pointerType ) );

		if ( boxHit !== undefined ) {

			pressBox( e, boxHit, scale );

			return;

		}

		const pathId = findPathAt( current.paths ?? EMPTY_PATHS, current.selectedPathId, contentPoint, scale, pathHitSize( e.pointerType ) );

		if ( pathId !== undefined ) {

			if ( pathId !== current.selectedPathId && current.onSelectPath ) current.onSelectPath( pathId );

			return;

		}

		if ( current.selectedPointId !== undefined && current.onSelectPoint ) current.onSelectPoint( undefined );
		if ( current.selectedBoxId !== undefined && current.onSelectBox ) current.onSelectBox( undefined );
		if ( current.selectedPathId !== undefined && current.onSelectPath ) current.onSelectPath( undefined );

	};

	// ポインタの下にあるものに合わせたカーソル。押したときと同じ順（点・枠・折れ線）で調べる
	const cursorAt = ( contentPoint: ViewportPoint, scale: number ) => {

		const current = propsRef.current;

		const pointId = findPointAt( current.points ?? EMPTY_POINTS, contentPoint, scale, HANDLE_HIT_SIZE_MOUSE );

		if ( pointId !== undefined ) {

			if ( current.onChangePoint ) return "move";
			if ( current.onSelectPoint ) return "pointer";

			return "default";

		}

		const boxHit = hitTestBoxes( current.boxes ?? EMPTY_BOXES, current.selectedBoxId, contentPoint, scale, HANDLE_HIT_SIZE_MOUSE );

		if ( boxHit !== undefined ) {

			if ( boxHit.id !== current.selectedBoxId || ! current.onChangeBox ) return "default";
			if ( boxHit.handle !== undefined ) return handleCursor( boxHit.handle );

			return "move";

		}

		const pathId = findPathAt( current.paths ?? EMPTY_PATHS, current.selectedPathId, contentPoint, scale, PATH_HIT_SIZE_MOUSE );

		if ( pathId !== undefined && pathId !== current.selectedPathId && current.onSelectPath ) return "pointer";

		return "default";

	};

	const onPointerDown = ( e: ReactPointerEvent<HTMLCanvasElement> ) => {

		const point = localPoint( e.currentTarget, e.clientX, e.clientY );

		if ( e.pointerType === "touch" ) {

			const touches = touchesRef.current;
			touches.set( e.pointerId, point );

			if ( touches.size >= 2 ) {

				startPinch();

				return;

			}

		}

		const panByMiddle = e.button === 1;
		const panBySpace = e.button === 0 && spaceHeldRef.current;

		if ( panByMiddle || panBySpace ) {

			e.preventDefault();
			startPan( e );

			return;

		}

		if ( e.button !== 0 ) return;

		e.preventDefault();
		pressOverlays( e, point );

	};

	// ボタンを押していない間だけ、ポインタの下にあるものに合わせてカーソルを変える
	const onPointerMove = ( e: ReactPointerEvent<HTMLCanvasElement> ) => {

		if ( e.buttons !== 0 || e.pointerType !== "mouse" ) return;

		const currentView = viewRef.current;

		if ( ! currentView ) return;

		const point = localPoint( e.currentTarget, e.clientX, e.clientY );
		const contentPoint = screenToContent( currentView, point );
		const cursor = cursorAt( contentPoint, currentView.scale );

		if ( cursor !== hoverCursor ) setHoverCursor( cursor );

	};

	// 中ボタンの押下でブラウザの自動スクロールが始まらないようにする
	const onMouseDown = ( e: ReactMouseEvent<HTMLCanvasElement> ) => {

		if ( e.button === 1 ) e.preventDefault();

	};

	/*-------------------------------
		拡大率の操作
	-------------------------------*/

	// 表示面の中央を中心に拡大率を変える
	const zoomAtCenter = ( nextScale: number ) => {

		const current = viewRef.current;

		if ( ! current ) return;

		const center = { x: size.width / 2, y: size.height / 2 };

		applyView( zoomViewAt( current, center, nextScale ) );

	};

	const onZoomOut = () => {

		const current = viewRef.current;

		if ( ! current ) return;

		zoomAtCenter( stepViewportScale( current.scale, - 1 ) );

	};

	const onZoomIn = () => {

		const current = viewRef.current;

		if ( ! current ) return;

		zoomAtCenter( stepViewportScale( current.scale, 1 ) );

	};

	const onResetScale = () => {

		zoomAtCenter( 1 );

	};

	const onFit = () => {

		applyView( fitView( props.contentWidth, props.contentHeight, size.width, size.height, FIT_MARGIN ) );

	};

	/*-------------------------------
		Render
	-------------------------------*/

	let cursor = hoverCursor;

	if ( spaceHeld ) {

		cursor = "grab";

	}

	if ( panning ) {

		cursor = "grabbing";

	}

	let scaleLabel = "";

	if ( view ) {

		scaleLabel = `${Math.round( view.scale * 100 )}%`;

	}

	return <div
		ref={containerRef}
		className={style.viewport}
		onPointerEnter={() => {

			hoveredRef.current = true;

		}}
		onPointerLeave={() => {

			hoveredRef.current = false;

		}}
	>
		<canvas
			ref={canvasRef}
			className={style.canvas}
			style={{ cursor }}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onMouseDown={onMouseDown}
		/>
		<div className={style.controls}>
			<button type="button" className={style.control} title="Zoom Out" onClick={onZoomOut}><MinusIcon size={12} /></button>
			<button type="button" className={style.control} data-scale="true" title="Zoom to 100%" onClick={onResetScale}>{scaleLabel}</button>
			<button type="button" className={style.control} title="Zoom In" onClick={onZoomIn}><PlusIcon size={12} /></button>
			<button type="button" className={style.control} title="Fit" onClick={onFit}>Fit</button>
		</div>
	</div>;

};
