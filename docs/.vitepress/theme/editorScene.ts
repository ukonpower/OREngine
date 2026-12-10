// エディタのデモでシーンを開くための URL と、そのシーンの画像

// tests/scene-shots が撮った WebGL のシーンの画像（ファイル名は <シーン名>-webgl.png）
const shots = import.meta.glob<string>( '@scene-shots/*-webgl.png', { eager: true, import: 'default' } );

const shotByScene = new Map(
	Object.entries( shots ).map( ( [ file, url ] ) => [ file.replace( /^.*\/|-webgl\.png$/g, '' ), url ] ),
);

// エディタのデモは ?scene=<シーン名> で開くシーンを選ぶ（host/app/src/static.tsx）
export const editorSceneUrl = ( editorDemoUrl: string, scene: string ) => `${editorDemoUrl}?scene=${encodeURIComponent( scene )}`;

export const sceneShot = ( scene: string ) => shotByScene.get( scene );
