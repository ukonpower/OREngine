import fs from 'node:fs';
import path from 'node:path';

// プロジェクトのディレクトリ直下の orengine.json。プロジェクトで1つに決まる、出力に効く値（描画方式・タイトル）を持ち、
// OREngine のプロジェクトの目印にもなる。シーンごとの出力（解像度・timeline など）はシーンのファイルが持つ

export const PROJECT_CONFIG_FILE = 'orengine.json';

// headless はテストで上書きするときだけ使うので、orengine.json には書けない
export const PROJECT_BACKENDS = [ 'webgl', 'webgpu' ] as const;

export type ProjectBackend = typeof PROJECT_BACKENDS[ number ];

export interface ProjectConfig {
	// player の document.title。API・CLI の識別子はディレクトリ名で、これは使わない
	title: string;
	backend: ProjectBackend;
}

export const projectConfigPath = ( projectDir: string ) => path.join( projectDir, PROJECT_CONFIG_FILE );

export const isProjectDir = ( dir: string ) => fs.existsSync( projectConfigPath( dir ) );

// orengine.json を読んで検証する。無い・読めない・値が不正なら、直し方を添えて投げる
export const readProjectConfig = ( projectDir: string ): ProjectConfig => {

	const file = projectConfigPath( projectDir );

	if ( ! fs.existsSync( file ) ) {

		throw new Error( `${file} がありません。プロジェクトのディレクトリに { "title": "<作品名>", "backend": "webgl" | "webgpu" } を置いてください` );

	}

	let data: unknown;

	try {

		data = JSON.parse( fs.readFileSync( file, 'utf-8' ) );

	} catch ( e ) {

		throw new Error( `${file} を JSON として読めません: ${( e as Error ).message}` );

	}

	const config = data as Partial<ProjectConfig> | null;

	if ( typeof config !== 'object' || config === null || Array.isArray( config ) ) {

		throw new Error( `${file} はオブジェクトで書いてください: { "title": "<作品名>", "backend": "webgl" | "webgpu" }` );

	}

	if ( typeof config.title !== 'string' ) {

		throw new Error( `${file} の title は文字列で書いてください: ${JSON.stringify( config.title )}` );

	}

	if ( ! PROJECT_BACKENDS.includes( config.backend as ProjectBackend ) ) {

		throw new Error( `${file} の backend は ${PROJECT_BACKENDS.join( ' / ' )} のどれかです: ${JSON.stringify( config.backend )}` );

	}

	return { title: config.title, backend: config.backend as ProjectBackend };

};
