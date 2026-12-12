import { DEPTH_FORMAT, GBUFFER_ATTACHMENTS, SCENE_FORMAT } from '../../backend/Bindings';

/*-------------------------------
	カメラ1台ぶんの中間バッファ

	gBuffer（MRT5）・シーン深度・シェーディング結果（と SSS 用にその diffuse だけ）・SSR が引く前フレームのシーンを持つ。
	キャンバスの実サイズに追従し、変わったときだけ作り直す。
	スーパーサンプリング中は、中間バッファを出力の scale 倍で持ち（width / height はこちら）、
	縮めた絵（resolve）とエディタの重ね描きが深度テストに使う深度（outputDepth）を出力の大きさで持つ。
-------------------------------*/

export class RenderTargets {

	// 中間バッファの大きさ（出力 × scale）
	public width: number;
	public height: number;

	// 出力（present・エディタの重ね描き・読み戻し）の大きさと、中間バッファとの比
	public outputWidth: number;
	public outputHeight: number;
	public scale: number;

	public gBuffer: GPUTexture[];
	public gBufferViews: GPUTextureView[];
	public depth: GPUTexture | null;
	public depthView: GPUTextureView | null;
	public scene: GPUTexture | null;
	public sceneView: GPUTextureView | null;
	public diffuse: GPUTexture | null;
	public diffuseView: GPUTextureView | null;
	public refraction: GPUTexture | null;
	public refractionView: GPUTextureView | null;
	public prevScene: GPUTexture | null;
	public prevSceneView: GPUTextureView | null;

	// scale > 1 のときだけ持つ、出力の大きさのバッファ
	public resolve: GPUTexture | null;
	public resolveView: GPUTextureView | null;
	public outputDepth: GPUTexture | null;
	public outputDepthView: GPUTextureView | null;

	constructor() {

		this.width = 0;
		this.height = 0;
		this.outputWidth = 0;
		this.outputHeight = 0;
		this.scale = 1;
		this.gBuffer = [];
		this.gBufferViews = [];
		this.depth = null;
		this.depthView = null;
		this.scene = null;
		this.sceneView = null;
		this.diffuse = null;
		this.diffuseView = null;
		this.refraction = null;
		this.refractionView = null;
		this.prevScene = null;
		this.prevSceneView = null;
		this.resolve = null;
		this.resolveView = null;
		this.outputDepth = null;
		this.outputDepthView = null;

	}

	// 出力の大きさと倍率からバッファを用意する（同じなら何もしない）
	public setSize( device: GPUDevice, outputWidth: number, outputHeight: number, scale: number ) {

		if ( this.outputWidth === outputWidth && this.outputHeight === outputHeight && this.scale === scale ) return;

		this.dispose();

		const width = outputWidth * scale;
		const height = outputHeight * scale;

		this.width = width;
		this.height = height;
		this.outputWidth = outputWidth;
		this.outputHeight = outputHeight;
		this.scale = scale;

		const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;

		this.gBuffer = GBUFFER_ATTACHMENTS.map( ( attachment ) => device.createTexture( {
			label: `gBuffer/${attachment.name}`,
			size: [ width, height ],
			format: attachment.format,
			// position はオートフォーカスの中心深度リードバック（copyTextureToBuffer）の元になる
			usage: attachment.name === 'position' ? usage | GPUTextureUsage.COPY_SRC : usage,
		} ) );

		this.gBufferViews = this.gBuffer.map( ( texture ) => texture.createView() );

		// スーパーサンプリング中は、縮めた深度（outputDepth）を作るときに読む
		this.depth = device.createTexture( {
			label: 'depth',
			size: [ width, height ],
			format: DEPTH_FORMAT,
			usage: scale > 1 ? usage : GPUTextureUsage.RENDER_ATTACHMENT,
		} );

		this.depthView = this.depth.createView();

		// SSS の結果を写し戻すので COPY_DST も持つ
		this.scene = device.createTexture( {
			label: 'scene',
			size: [ width, height ],
			format: SCENE_FORMAT,
			usage: usage | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
		} );

		this.sceneView = this.scene.createView();

		// シェーディング結果のうち diffuse だけ。SSS がぼかす入力
		this.diffuse = device.createTexture( {
			label: 'diffuse',
			size: [ width, height ],
			format: SCENE_FORMAT,
			usage,
		} );

		this.diffuseView = this.diffuse.createView();

		// forward描画前のシーンのコピー。forwardマテリアルが背景として読む
		this.refraction = device.createTexture( {
			label: 'refraction',
			size: [ width, height ],
			format: SCENE_FORMAT,
			usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
		} );

		this.refractionView = this.refraction.createView();

		// 前フレームの不透明の forward まで描き終えたシーン。シェーディングより前に走る SSR が反射色として引く
		this.prevScene = device.createTexture( {
			label: 'prevScene',
			size: [ width, height ],
			format: SCENE_FORMAT,
			usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
		} );

		this.prevSceneView = this.prevScene.createView();

		if ( scale > 1 ) {

			this.resolve = device.createTexture( {
				label: 'resolve',
				size: [ outputWidth, outputHeight ],
				format: SCENE_FORMAT,
				usage,
			} );

			this.resolveView = this.resolve.createView();

			this.outputDepth = device.createTexture( {
				label: 'outputDepth',
				size: [ outputWidth, outputHeight ],
				format: DEPTH_FORMAT,
				usage: GPUTextureUsage.RENDER_ATTACHMENT,
			} );

			this.outputDepthView = this.outputDepth.createView();

		}

	}

	// エディタの重ね描き（出力の大きさ）が深度テストに使う深度
	public get presentDepthView() {

		return this.scale > 1 ? this.outputDepthView : this.depthView;

	}

	public dispose() {

		this.gBuffer.forEach( ( texture ) => texture.destroy() );
		this.gBuffer = [];
		this.gBufferViews = [];

		this.depth?.destroy();
		this.depth = null;
		this.depthView = null;

		this.scene?.destroy();
		this.scene = null;
		this.sceneView = null;

		this.diffuse?.destroy();
		this.diffuse = null;
		this.diffuseView = null;

		this.refraction?.destroy();
		this.refraction = null;
		this.refractionView = null;

		this.prevScene?.destroy();
		this.prevScene = null;
		this.prevSceneView = null;

		this.resolve?.destroy();
		this.resolve = null;
		this.resolveView = null;

		this.outputDepth?.destroy();
		this.outputDepth = null;
		this.outputDepthView = null;

	}

}
