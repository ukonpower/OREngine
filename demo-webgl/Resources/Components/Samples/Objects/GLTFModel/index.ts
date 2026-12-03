import * as MXP from 'maxpower';

// glb を読み、中のエンティティを子に置く。GLTFLoader が作るマテリアル（unlit など）を確かめるシーンで使う
export class GLTFModel extends MXP.Component {

	private _path: string;
	private _model: MXP.Entity | null;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this._path = "";
		this._model = null;

		// `/` 始まりは配信のルート（public/）からのパス。BLidgeClient の gltfPath と同じ扱い
		this.field( "path", () => this._path, ( v: string ) => {

			if ( v === this._path ) return;

			this._path = v;
			this.load();

		} );

	}

	public dispose() {

		super.dispose();

		this.removeModel();

	}

	// path の glb を読み直して、前のモデルと差し替える
	private async load() {

		const path = this._path;

		this.removeModel();

		if ( path === "" ) return;

		let url = path;

		if ( path.startsWith( "/" ) ) {

			url = BASE_PATH + path;

		}

		const loader = new MXP.GLTFLoader( this.engine );
		const gltf = await loader.load( url );

		// 読んでいる間に path が変わったり、コンポーネントが外されたりしたら捨てる
		if ( path !== this._path || this._disposed ) return;

		this._model = gltf.scene;
		this.entity.add( gltf.scene );

	}

	private removeModel() {

		if ( ! this._model ) return;

		this.entity.remove( this._model );
		this._model = null;

	}

}
