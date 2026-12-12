// 拡大縮小・移動ができる表示面（Viewport）の座標の計算。
// 中身の座標（画像ならピクセル）と画面の座標（表示面の左上を原点とする CSS px）を、拡大率と表示位置で結ぶ

/*-------------------------------
	Types
-------------------------------*/

// 表示の拡大率と位置。画面の座標 = 中身の座標 × scale + ( x, y )
export type ViewportView = {
	scale: number;
	x: number;
	y: number;
};

export type ViewportPoint = {
	x: number;
	y: number;
};

export type ViewportRect = {
	x: number;
	y: number;
	width: number;
	height: number;
};

// 枠の四隅のつまみ。n / s が上下、w / e が左右
export type ViewportHandle = "nw" | "ne" | "sw" | "se";

// ホイールの1回分を拡大縮小と移動のどちらに使うか
export type ViewportWheelGesture = "zoom" | "pan";

// ホイールのイベントのうち、拡大縮小か移動かの判定と量に使う値（WheelEvent をそのまま渡せる）
export type ViewportWheelInput = {
	deltaX: number;
	deltaY: number;
	deltaMode: number;
	ctrlKey: boolean;
};

/*-------------------------------
	拡大率
-------------------------------*/

export const VIEWPORT_MIN_SCALE = 1 / 16;
export const VIEWPORT_MAX_SCALE = 32;

// マウスのホイールの delta 1 あたりの拡大率の変化（指数）。1 目盛り（delta 100）で約 1.2 倍
const WHEEL_ZOOM_SPEED = 0.002;

// トラックパッドのピンチ（ctrlKey 付きのホイール）の delta 1 あたりの拡大率の変化（指数）。ピンチの delta は小さいので速くする
const PINCH_ZOOM_SPEED = 0.01;

// 拡大率を 1/16〜32 倍の範囲に収める
export const clampViewportScale = ( scale: number ) => {

	return Math.min( VIEWPORT_MAX_SCALE, Math.max( VIEWPORT_MIN_SCALE, scale ) );

};

// −／＋ で移る次の拡大率。2 の累乗の段（…, 50%, 100%, 200%, …）へ移る
export const stepViewportScale = ( scale: number, direction: 1 | - 1 ) => {

	// 段ちょうどの値が浮動小数の誤差で1つ下の段と見なされないよう、少しだけ余裕を持たせる
	const EPSILON = 1e-6;
	const level = Math.log2( scale );

	let nextLevel = Math.floor( level + EPSILON ) + 1;

	if ( direction < 0 ) {

		nextLevel = Math.ceil( level - EPSILON ) - 1;

	}

	return clampViewportScale( Math.pow( 2, nextLevel ) );

};

// ホイールの1回分を拡大縮小と移動のどちらに使うか決める。
// ブラウザは端末を教えないので、トラックパッドの2本指（細かい値・横の成分を持つ）とマウスのホイールを値の形で見分ける
export const wheelGesture = ( input: ViewportWheelInput ): ViewportWheelGesture => {

	// トラックパッドのピンチは ctrlKey 付きのホイールとして届く
	if ( input.ctrlKey ) return "zoom";

	// 行・ページ単位で届くのはマウスのホイールだけ（Firefox）
	if ( input.deltaMode !== 0 ) return "zoom";

	if ( input.deltaX !== 0 ) return "pan";

	if ( ! Number.isInteger( input.deltaY ) ) return "pan";

	// マウスのホイールの 1 目盛りは delta 50 以上で届く。それより小さい整数はトラックパッドの2本指
	if ( Math.abs( input.deltaY ) < 50 ) return "pan";

	return "zoom";

};

// 拡大縮小に使うホイールの1回分で、拡大率を何倍にするか。上へ回す（deltaY が負）と拡大する
export const wheelZoomFactor = ( input: ViewportWheelInput ) => {

	let speed = WHEEL_ZOOM_SPEED;

	if ( input.ctrlKey ) {

		speed = PINCH_ZOOM_SPEED;

	}

	// 行単位（Firefox）は 1 行を 1 目盛りの 1/3 として px に直す
	let deltaY = input.deltaY;

	if ( input.deltaMode === 1 ) {

		deltaY = deltaY * 33;

	}

	if ( input.deltaMode === 2 ) {

		deltaY = deltaY * 100;

	}

	return Math.exp( - deltaY * speed );

};

/*-------------------------------
	座標の変換
-------------------------------*/

// 中身の座標を画面の座標へ
export const contentToScreen = ( view: ViewportView, point: ViewportPoint ): ViewportPoint => {

	return {
		x: point.x * view.scale + view.x,
		y: point.y * view.scale + view.y,
	};

};

// 画面の座標を中身の座標へ
export const screenToContent = ( view: ViewportView, point: ViewportPoint ): ViewportPoint => {

	return {
		x: ( point.x - view.x ) / view.scale,
		y: ( point.y - view.y ) / view.scale,
	};

};

// 中身の矩形を画面の矩形へ
export const contentRectToScreen = ( view: ViewportView, rect: ViewportRect ): ViewportRect => {

	return {
		x: rect.x * view.scale + view.x,
		y: rect.y * view.scale + view.y,
		width: rect.width * view.scale,
		height: rect.height * view.scale,
	};

};

// 画面上の点（ポインタの位置など）の下にある中身の点を動かさずに、拡大率を変える
export const zoomViewAt = ( view: ViewportView, screenPoint: ViewportPoint, nextScale: number ): ViewportView => {

	const scale = clampViewportScale( nextScale );
	const contentPoint = screenToContent( view, screenPoint );

	return {
		scale,
		x: screenPoint.x - contentPoint.x * scale,
		y: screenPoint.y - contentPoint.y * scale,
	};

};

// 2 本指のピンチ。始めたときの 2 点の中点の下にあった中身の点を今の中点へ運び、2 点の距離の比で拡大率を変える
export const pinchView = ( startView: ViewportView, startCenter: ViewportPoint, startDistance: number, center: ViewportPoint, distance: number ): ViewportView => {

	let ratio = 1;

	if ( startDistance > 0 ) {

		ratio = distance / startDistance;

	}

	const scale = clampViewportScale( startView.scale * ratio );
	const contentPoint = screenToContent( startView, startCenter );

	return {
		scale,
		x: center.x - contentPoint.x * scale,
		y: center.y - contentPoint.y * scale,
	};

};

// 中身全体が表示面に収まり、中央に来る表示。margin は表示面の四辺に空ける画面上の余白（px）
export const fitView = ( contentWidth: number, contentHeight: number, viewportWidth: number, viewportHeight: number, margin: number ): ViewportView => {

	const availableWidth = Math.max( 1, viewportWidth - margin * 2 );
	const availableHeight = Math.max( 1, viewportHeight - margin * 2 );

	let scale = 1;

	if ( contentWidth > 0 && contentHeight > 0 ) {

		scale = clampViewportScale( Math.min( availableWidth / contentWidth, availableHeight / contentHeight ) );

	}

	return {
		scale,
		x: ( viewportWidth - contentWidth * scale ) / 2,
		y: ( viewportHeight - contentHeight * scale ) / 2,
	};

};

/*-------------------------------
	当たり判定
-------------------------------*/

// 矩形の四隅の位置
export const handlePosition = ( rect: ViewportRect, handle: ViewportHandle ): ViewportPoint => {

	let x = rect.x;
	let y = rect.y;

	if ( handle === "ne" || handle === "se" ) {

		x = rect.x + rect.width;

	}

	if ( handle === "sw" || handle === "se" ) {

		y = rect.y + rect.height;

	}

	return { x, y };

};

const HANDLES: ViewportHandle[] = [ "nw", "ne", "sw", "se" ];

// 中身の座標の点が、矩形のどのつまみに当たるか。つまみの大きさは画面上の px で受け、拡大率で中身の単位へ直す
export const hitTestHandle = ( rect: ViewportRect, point: ViewportPoint, scale: number, handleSizePx: number ): ViewportHandle | undefined => {

	const half = handleSizePx / 2 / scale;

	for ( const handle of HANDLES ) {

		const position = handlePosition( rect, handle );
		const insideX = Math.abs( point.x - position.x ) <= half;
		const insideY = Math.abs( point.y - position.y ) <= half;

		if ( insideX && insideY ) return handle;

	}

	return undefined;

};

// 中身の座標の点が矩形の中（辺の上を含む）にあるか
export const hitTestRect = ( rect: ViewportRect, point: ViewportPoint ) => {

	const insideX = point.x >= rect.x && point.x <= rect.x + rect.width;
	const insideY = point.y >= rect.y && point.y <= rect.y + rect.height;

	return insideX && insideY;

};

// 点を含む矩形のうち、最も手前（配列の後ろ）のものの id。どれにも当たらなければ undefined
export const findRectAt = ( rects: readonly ( ViewportRect & { id: string } )[], point: ViewportPoint ): string | undefined => {

	for ( let i = rects.length - 1; i >= 0; i -- ) {

		const rect = rects[ i ];

		if ( hitTestRect( rect, point ) ) return rect.id;

	}

	return undefined;

};

// 押した点に当たった枠と、つまみに当たったならそのつまみ。
// 選んでいる枠のつまみと中を先に調べ、ほかの枠と重なっていても選んでいる枠を動かせるようにする
export const hitTestBoxes = ( rects: readonly ( ViewportRect & { id: string } )[], selectedId: string | undefined, point: ViewportPoint, scale: number, handleSizePx: number ): { id: string, handle?: ViewportHandle } | undefined => {

	for ( const rect of rects ) {

		if ( rect.id !== selectedId ) continue;

		const handle = hitTestHandle( rect, point, scale, handleSizePx );

		if ( handle !== undefined ) return { id: rect.id, handle };

		if ( hitTestRect( rect, point ) ) return { id: rect.id };

	}

	const id = findRectAt( rects, point );

	if ( id === undefined ) return undefined;

	return { id };

};

/*-------------------------------
	大きさの変更
-------------------------------*/

// つまみを中身の単位で ( dx, dy ) 動かしたときの矩形。対角の隅は動かさず、越えたら向きを入れ替えて幅・高さを正に保つ
export const resizeRectByHandle = ( rect: ViewportRect, handle: ViewportHandle, dx: number, dy: number ): ViewportRect => {

	let left = rect.x;
	let top = rect.y;
	let right = rect.x + rect.width;
	let bottom = rect.y + rect.height;

	if ( handle === "nw" || handle === "sw" ) {

		left = left + dx;

	} else {

		right = right + dx;

	}

	if ( handle === "nw" || handle === "ne" ) {

		top = top + dy;

	} else {

		bottom = bottom + dy;

	}

	const x = Math.min( left, right );
	const y = Math.min( top, bottom );

	return {
		x,
		y,
		width: Math.max( left, right ) - x,
		height: Math.max( top, bottom ) - y,
	};

};

/*-------------------------------
	点と線の当たり判定
-------------------------------*/

// 点から線分 a-b までの距離
export const distanceToSegment = ( point: ViewportPoint, a: ViewportPoint, b: ViewportPoint ) => {

	const abX = b.x - a.x;
	const abY = b.y - a.y;
	const lengthSquared = abX * abX + abY * abY;

	// 両端が同じ位置なら、その点までの距離
	if ( lengthSquared === 0 ) return Math.hypot( point.x - a.x, point.y - a.y );

	// 線分の上で最も近い位置（0 が a、1 が b）
	const projected = ( ( point.x - a.x ) * abX + ( point.y - a.y ) * abY ) / lengthSquared;
	const ratio = Math.min( 1, Math.max( 0, projected ) );

	return Math.hypot( point.x - ( a.x + abX * ratio ), point.y - ( a.y + abY * ratio ) );

};

// 点が多角形の中にあるか。点から右へ伸ばした半直線が辺を奇数回またげば中
export const pointInPolygon = ( polygon: readonly ViewportPoint[], point: ViewportPoint ) => {

	let inside = false;

	for ( let i = 0; i < polygon.length; i ++ ) {

		const a = polygon[ i ];
		const b = polygon[ ( i + polygon.length - 1 ) % polygon.length ];

		const straddles = ( a.y > point.y ) !== ( b.y > point.y );

		if ( ! straddles ) continue;

		const crossX = a.x + ( point.y - a.y ) / ( b.y - a.y ) * ( b.x - a.x );

		if ( point.x < crossX ) inside = ! inside;

	}

	return inside;

};

// 中身の座標の点が、折れ線・多角形に当たるか。線は画面上の px の幅で掴め、閉じた形は中も当たる
export const hitTestPath = ( points: readonly ViewportPoint[], closed: boolean, point: ViewportPoint, scale: number, lineSizePx: number ) => {

	const tolerance = lineSizePx / 2 / scale;

	for ( let i = 0; i + 1 < points.length; i ++ ) {

		if ( distanceToSegment( point, points[ i ], points[ i + 1 ] ) <= tolerance ) return true;

	}

	if ( ! closed || points.length < 3 ) return false;

	// 終点から始点へ戻る辺
	if ( distanceToSegment( point, points[ points.length - 1 ], points[ 0 ] ) <= tolerance ) return true;

	return pointInPolygon( points, point );

};

// 点に当たった折れ線・多角形のうち、選んでいるもの、無ければ最も手前（配列の後ろ）のものの id
export const findPathAt = ( paths: readonly { id: string, points: readonly ViewportPoint[], closed?: boolean }[], selectedId: string | undefined, point: ViewportPoint, scale: number, lineSizePx: number ): string | undefined => {

	let found: string | undefined = undefined;

	for ( const path of paths ) {

		if ( ! hitTestPath( path.points, path.closed === true, point, scale, lineSizePx ) ) continue;

		if ( path.id === selectedId ) return path.id;

		found = path.id;

	}

	return found;

};

// 中身の座標の点に当たった点（つまみ）のうち、最も手前（配列の後ろ）のものの id。つまみの大きさは画面上の px で受ける
export const findPointAt = ( points: readonly ( ViewportPoint & { id: string } )[], point: ViewportPoint, scale: number, sizePx: number ): string | undefined => {

	const half = sizePx / 2 / scale;

	for ( let i = points.length - 1; i >= 0; i -- ) {

		const candidate = points[ i ];
		const insideX = Math.abs( point.x - candidate.x ) <= half;
		const insideY = Math.abs( point.y - candidate.y ) <= half;

		if ( insideX && insideY ) return candidate.id;

	}

	return undefined;

};
