/// <reference types="vite/client" />

declare const BASE_PATH: string;
// API・CLI の識別子（プロジェクトのディレクトリ名）。エディタのページだけで定義される
declare const __OR_PROJECT_NAME__: string;
// orengine.json の title。player だけで定義される
declare const __OR_PROJECT_TITLE__: string;
declare const __OR_DEFAULT_SCENE__: string;

declare module '*.fs' {
	const content: string;
	export default content;
}

declare module '*.vs' {
	const content: string;
	export default content;
}

declare module '*.glsl' {
	const content: string;
	export default content;
}

declare module '*.wgsl' {
	const content: string;
	export default content;
}

declare module '@or-scene' {
	const data: any;
	export default data;
}

declare module '@or-editor' {
	const data: any;
	export default data;
}
