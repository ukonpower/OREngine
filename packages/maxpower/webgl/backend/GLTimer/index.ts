import { gpuWait } from '../../../core/utils/GPUWait';

import type { GPUPassTime, RenderViewContract } from '../../../core';

// 空の待ちの時間をならす割合（新しい1回の重み）
const OVERHEAD_SMOOTHING = 0.1;

// パスごとの GPU の時間を、パスの前後で GPU の完了を待って CPU の時計で測る（DEV のプロファイラー用）。
// Mac の Chrome（ANGLE の Metal）では EXT_disjoint_timer_query_webgl2 の値に前の処理の分が足されて返り、パスごとに分けて測れないため。
// 待つと描画が止まって遅くなるので、プロファイラーが測っている間だけ測る。GLBackend が DEV のときだけ作るので、player には入らない
export class GLTimer {

	private _gl: WebGL2RenderingContext;
	// 待つための 1x1 の描画先。clear してから読むと、ANGLE はそれまでに積んだ処理がすべて終わるまで待つ
	// （書き込みの無い描画先から読んでも待たない）
	private _syncFrameBuffer: WebGLFramebuffer | null;
	private _pixel: Uint8Array;
	// 記録中のフレーム。測っていないフレームは null
	private _frame: GPUPassTime[] | null;
	// 今測っているパスの入れ子の深さ。一番外のパスだけを測る
	private _depth: number;
	private _passName: string;
	private _passView: RenderViewContract | null;
	private _passStart: number;
	// 何も描かずに待ったときにかかる時間。パスの時間から差し引く
	private _overhead: number;

	// 測る範囲と、描いているビュー。undefined の間（エディタの重ね描きなど、レンダラーの描画の外）は測らない。
	// null はビューに依らないパス（prepareScene の影・環境マップ）
	public view: RenderViewContract | null | undefined;

	constructor( gl: WebGL2RenderingContext ) {

		this._gl = gl;
		this._syncFrameBuffer = null;
		this._pixel = new Uint8Array( 4 );
		this._frame = null;
		this._depth = 0;
		this._passName = '';
		this._passView = null;
		this._passStart = 0;
		this._overhead = - 1;
		this.view = undefined;

	}

	// それまでに積んだ GPU の処理が終わるまで待つ。待った時間は gpuWait に足す（CPU の時間から引くため）
	private _sync() {

		const gl = this._gl;
		const start = performance.now();

		if ( ! this._syncFrameBuffer ) {

			const texture = gl.createTexture();
			gl.bindTexture( gl.TEXTURE_2D, texture );
			gl.texStorage2D( gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1 );
			gl.bindTexture( gl.TEXTURE_2D, null );

			this._syncFrameBuffer = gl.createFramebuffer();
			const prev = gl.getParameter( gl.FRAMEBUFFER_BINDING );
			gl.bindFramebuffer( gl.FRAMEBUFFER, this._syncFrameBuffer );
			gl.framebufferTexture2D( gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0 );
			gl.bindFramebuffer( gl.FRAMEBUFFER, prev );

		}

		const draw = gl.getParameter( gl.DRAW_FRAMEBUFFER_BINDING );
		const read = gl.getParameter( gl.READ_FRAMEBUFFER_BINDING );
		const scissor = gl.isEnabled( gl.SCISSOR_TEST );
		const colorMask = gl.getParameter( gl.COLOR_WRITEMASK );

		gl.bindFramebuffer( gl.FRAMEBUFFER, this._syncFrameBuffer );
		gl.disable( gl.SCISSOR_TEST );
		gl.colorMask( true, true, true, true );
		gl.clear( gl.COLOR_BUFFER_BIT );
		gl.readPixels( 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this._pixel );

		gl.colorMask( colorMask[ 0 ], colorMask[ 1 ], colorMask[ 2 ], colorMask[ 3 ] );

		if ( scissor ) gl.enable( gl.SCISSOR_TEST );

		gl.bindFramebuffer( gl.DRAW_FRAMEBUFFER, draw );
		gl.bindFramebuffer( gl.READ_FRAMEBUFFER, read );

		gpuWait.total += performance.now() - start;

	}

	// 前のフレームの記録を閉じ、enabled なら新しいフレームの記録を始める。閉じたフレームの結果を返す（測っていなければ null）。
	// prepareScene の頭で1回呼ぶ。ここから prepareScene の終わりまでは、ビューに依らないパスとして測る
	public beginFrame( enabled: boolean ): GPUPassTime[] | null {

		const done = this._frame && this._frame.length > 0 ? this._frame : null;

		this._frame = null;
		this._depth = 0;
		this.view = null;

		if ( enabled ) {

			this._frame = [];

			// 空の待ちの時間を測ってならす
			this._sync();
			const t = performance.now();
			this._sync();
			const overhead = performance.now() - t;

			this._overhead = this._overhead < 0 ? overhead : this._overhead + ( overhead - this._overhead ) * OVERHEAD_SMOOTHING;

		}

		return done;

	}

	// view の範囲の中で、name の区間の GPU の時間を測り始める
	public beginPass( name: string ) {

		if ( ! this._frame || this.view === undefined ) return;

		this._depth ++;

		if ( this._depth > 1 ) return;

		this._sync();

		this._passName = name;
		this._passView = this.view;
		this._passStart = performance.now();

	}

	public endPass() {

		if ( this._depth === 0 ) return;

		this._depth --;

		if ( this._depth > 0 || ! this._frame ) return;

		this._sync();

		const ms = performance.now() - this._passStart - this._overhead;

		this._frame.push( { name: this._passName, view: this._passView, ms: Math.max( 0, ms ) } );

	}

}
