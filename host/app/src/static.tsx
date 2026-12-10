import ReactDOM from 'react-dom/client';

import EditorData from '@or-editor';
import { EditorPageStatic } from 'orengine/react';

import { initResouces, initResourceInstances } from '../Resources/registry';

import { projectFieldUIs } from './editorFieldUIs';
import { projectPanels } from './editorPanels';

import type { OREngineProjectData } from 'orengine';

// 開くシーンを ?scene=<名前> で選ぶ（ドキュメントの「エディタで開く」がこの形でリンクする）
const SCENE_PARAM = 'scene';

// シーンは開くときに、そのシーンのファイルだけを読み込む
const sceneLoaders = new Map(
	Object.entries( import.meta.glob<OREngineProjectData>( '@or-scenes/*.json', { import: 'default' } ) )
		.map( ( [ file, load ] ) => [ file.replace( /^.*\/|\.json$/g, '' ), load ] ),
);

// URL で指定したシーンが無ければ、既定のシーンを開く
const resolveSceneName = () => {

	const requested = new URLSearchParams( location.search ).get( SCENE_PARAM );

	if ( requested === null ) return __OR_DEFAULT_SCENE__;

	if ( ! sceneLoaders.has( requested ) ) {

		console.error( `URL で指定されたシーンがありません: ${requested}` );
		return __OR_DEFAULT_SCENE__;

	}

	return requested;

};

const start = async () => {

	const sceneName = resolveSceneName();
	const load = sceneLoaders.get( sceneName );

	if ( ! load ) {

		throw new Error( `既定のシーンがありません: ${sceneName}` );

	}

	const sceneData = await load();

	document.title = `${sceneName} | OREngine`;

	initResouces();

	ReactDOM.createRoot( document.getElementById( 'root' )! ).render(
		<EditorPageStatic
			projectName={__OR_PROJECT_NAME__}
			sceneData={sceneData}
			editorData={EditorData as any}
			initResourceInstances={initResourceInstances}
			panels={projectPanels}
			fieldUIs={projectFieldUIs}
		/>
	);

};

start();
