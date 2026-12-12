import { useEffect, useState } from 'react';

import * as MXP from 'maxpower';
import { profileTargetView } from 'orengine/editor';

import { useOREditor } from '../../../hooks/useOREditor';

// 表示を更新する間隔（ms）。Profiler パネルと同じ
const UPDATE_INTERVAL = 300;

// パスごとの GPU の時間（1フレームあたりの平均 ms）を、パスの名前の最初の区切り（bloom/blur/0/h → bloom）でまとめて返す。
// 自分では測り始めない（WebGL の計測は描画を遅くするため）。Profiler パネルなどが測っている間だけ値が入り、止まると null に戻る
export const usePassTimes = () => {

	const { editor, engine } = useOREditor();

	const [ times, setTimes ] = useState<Map<string, number> | null>( null );

	useEffect( () => {

		const renderer = engine.renderer;
		const sums = new Map<string, number>();

		let frames = 0;

		const onGPUTimes = ( list: MXP.GPUPassTime[] ) => {

			const target = profileTargetView( editor );

			frames ++;

			for ( const time of list ) {

				if ( time.view !== null && target !== null && time.view !== target ) continue;

				const name = time.name.split( '/' )[ 0 ];

				sums.set( name, ( sums.get( name ) || 0 ) + time.ms );

			}

		};

		const timer = window.setInterval( () => {

			if ( frames === 0 ) {

				setTimes( null );

				return;

			}

			const averages = new Map<string, number>();

			sums.forEach( ( sum, name ) => averages.set( name, sum / frames ) );

			setTimes( averages );

			sums.clear();
			frames = 0;

		}, UPDATE_INTERVAL );

		renderer.on( 'gpuTimes', onGPUTimes );

		return () => {

			renderer.off( 'gpuTimes', onGPUTimes );
			window.clearInterval( timer );

		};

	}, [ editor, engine ] );

	return times;

};
