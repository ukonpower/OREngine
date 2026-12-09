import { useEffect, useMemo, useState } from 'react';

import { Profiler as ProfilerCore, ProfileResult, ProfileStat } from 'orengine/editor';

import { useOREditor } from '../../hooks/useOREditor';

import style from './index.module.scss';

// 表示を更新する間隔（ms）
const UPDATE_INTERVAL = 300;

const CPU_STAGES = [ 'update', 'matrix', 'prepareRender', 'prepareScene', 'render' ] as const;

// 1つのパス・まとまりの1行
type Row = { name: string, avg: number, max?: number };

// GPU のパスを名前の最初の区切り（bloom/blur/0/h → bloom）でまとめたもの
type PassGroup = Row & { children: Row[] };

const getColorForDuration = ( duration: number ): string => {

	if ( duration < 2 ) {

		const ratio = duration / 2;
		const r = Math.floor( 100 + ratio * 100 );
		return `rgb(${r}, 200, 100)`;

	} else if ( duration < 5 ) {

		const ratio = ( duration - 2 ) / 3;
		const g = Math.floor( 200 - ratio * 50 );
		return `rgb(200, ${g}, 100)`;

	} else if ( duration < 10 ) {

		const ratio = ( duration - 5 ) / 5;
		const g = Math.floor( 150 - ratio * 80 );
		const b = Math.floor( 100 - ratio * 50 );
		return `rgb(200, ${g}, ${b})`;

	} else {

		return 'rgb(200, 70, 50)';

	}

};

const formatNumber = ( value: number ): string => {

	if ( value >= 10 ) return value.toFixed( 1 );

	if ( value >= 1 ) return value.toFixed( 2 );

	return value.toFixed( 3 );

};

const groupPasses = ( passes: ProfileResult[ 'gpu' ] ): PassGroup[] => {

	if ( ! passes ) return [];

	const groups = new Map<string, PassGroup>();

	for ( const pass of passes.passes ) {

		const name = pass.name.split( '/' )[ 0 ];
		let group = groups.get( name );

		if ( ! group ) {

			group = { name, avg: 0, children: [] };
			groups.set( name, group );

		}

		group.avg += pass.avg;
		group.children.push( pass );

	}

	// 1つだけのまとまりは、そのパスの最大も出す
	groups.forEach( group => {

		if ( group.children.length === 1 ) group.max = group.children[ 0 ].max;

	} );

	return [ ...groups.values() ].sort( ( a, b ) => b.avg - a.avg );

};

const ItemRow = ( props: { row: Row, total: number, indent?: boolean, onClick?: () => void, open?: boolean } ) => {

	const { row, total } = props;
	const color = getColorForDuration( row.avg );
	const barWidth = total > 0 ? ( row.avg / total ) * 100 : 0;

	return (
		<div className={`${style.item} ${props.onClick ? style.clickable : ''} ${props.indent ? style.indent : ''}`} onClick={props.onClick}>
			<div className={style.itemRow}>
				<span className={style.itemName} title={row.name}>
					{props.open !== undefined && <span className={style.fold}>{props.open ? '▾' : '▸'}</span>}
					{row.name}
				</span>
				<span className={style.itemTime} style={{ color }}>{formatNumber( row.avg )}</span>
				<span className={style.itemStats}>{row.max !== undefined ? formatNumber( row.max ) : ''}</span>
			</div>
			<div className={style.progressBar}>
				<div className={style.progressFill} style={{ width: `${barWidth}%`, backgroundColor: color }} />
			</div>
		</div>
	);

};

const statRow = ( name: string, s: ProfileStat ): Row => ( { name, avg: s.avg, max: s.max } );

// フレームの CPU の時間と、パスごとの GPU の時間（直近 60 フレームの平均・最大。ms）
export const Profiler = () => {

	const { editor } = useOREditor();
	const profiler = useMemo( () => new ProfilerCore( editor ), [ editor ] );
	const [ result, setResult ] = useState<ProfileResult | null>( null );
	// 測っている間は WebGL の描画が遅くなる（GPU を待って測る）ので、押してから測る
	const [ isRunning, setIsRunning ] = useState( false );
	const [ openGroups, setOpenGroups ] = useState<Set<string>>( () => new Set() );

	useEffect( () => {

		if ( ! isRunning ) return;

		profiler.start();

		const timer = window.setInterval( () => setResult( profiler.result() ), UPDATE_INTERVAL );

		return () => {

			window.clearInterval( timer );
			profiler.stop();

		};

	}, [ profiler, isRunning ] );

	const toggleGroup = ( name: string ) => {

		setOpenGroups( prev => {

			const next = new Set( prev );

			if ( next.has( name ) ) {

				next.delete( name );

			} else {

				next.add( name );

			}

			return next;

		} );

	};

	const cpu = result && result.frames.cpu > 0 ? result.cpu : null;
	const gpu = result ? result.gpu : null;
	const groups = groupPasses( gpu );

	return (
		<div className={style.container}>
			<div className={style.headerRow}>
				<span className={style.totalTime}>
					CPU {cpu ? formatNumber( cpu.total.avg ) : '-'}ms / GPU {gpu ? formatNumber( gpu.total.avg ) : '-'}ms
				</span>
				<button
					className={style.toggleButton}
					onClick={() => setIsRunning( ! isRunning )}
					title={isRunning ? 'Pause' : 'Resume'}
				>
					{isRunning ? '⏸' : '▶'}
				</button>
			</div>

			{! isRunning && ! result && <div className={style.note}>▶ で測り始める（WebGL は測っている間、描画が遅くなる）</div>}

			{result && result.resolution && (
				<div className={style.note}>{result.resolution[ 0 ]}×{result.resolution[ 1 ]} · frame {formatNumber( result.interval.avg )}ms · avg / max</div>
			)}

			<div className={style.sectionTitle}>CPU</div>
			<div className={style.group}>
				{cpu && CPU_STAGES.map( stage => (
					<ItemRow key={stage} row={statRow( stage, cpu[ stage ] )} total={cpu.total.avg} />
				) )}
				{cpu && cpu.otherViews.avg > 0 && <ItemRow row={statRow( 'otherViews', cpu.otherViews )} total={cpu.total.avg} />}
			</div>

			<div className={style.sectionTitle}>GPU</div>
			<div className={style.group}>
				{! gpu && cpu && <div className={style.note}>GPU の時間を測れていません</div>}
				{gpu && groups.map( group => {

					const single = group.children.length === 1 && group.children[ 0 ].name === group.name;
					const open = openGroups.has( group.name );

					if ( single ) return <ItemRow key={group.name} row={group} total={gpu.total.avg} />;

					return (
						<div key={group.name}>
							<ItemRow row={group} total={gpu.total.avg} open={open} onClick={() => toggleGroup( group.name )} />
							{open && group.children.map( child => (
								<ItemRow key={child.name} row={child} total={gpu.total.avg} indent />
							) )}
						</div>
					);

				} )}
				{gpu && gpu.otherViews.avg > 0 && <ItemRow row={statRow( 'otherViews', gpu.otherViews )} total={gpu.total.avg} />}
			</div>
		</div>
	);

};
