import '../src/styles/style.scss';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';

const rootElement = document.getElementById( 'root' );

if ( rootElement === null ) {

	throw new Error( '#root が見つからない' );

}

createRoot( rootElement ).render(
	<StrictMode>
		<App />
	</StrictMode>
);
