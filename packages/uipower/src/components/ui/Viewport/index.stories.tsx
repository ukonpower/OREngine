import { useCallback, useMemo, useState } from 'react';

import { Viewport } from '.';

import type { OverlayBox, OverlayPath, OverlayPoint } from '.';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Viewport',
	component: Viewport,
	// 親いっぱいに伸びるので、エディタの表示面ほどの枠を与える
	decorators: [ ( Story ) => <div style={{ width: '100%', height: '480px' }}><Story /></div> ],
} satisfies Meta<typeof Viewport>;

export default meta;

type Story = StoryObj<typeof meta>;

/*-------------------------------
	中身の絵
-------------------------------*/

const IMAGE_WIDTH = 640;
const IMAGE_HEIGHT = 400;

// 外部の画像に頼らず、その場で canvas に描いた図柄を中身にする
const createImage = () => {

	const canvas = document.createElement( "canvas" );
	canvas.width = IMAGE_WIDTH;
	canvas.height = IMAGE_HEIGHT;

	const ctx = canvas.getContext( "2d" );

	if ( ! ctx ) return canvas;

	const gradient = ctx.createLinearGradient( 0, 0, IMAGE_WIDTH, IMAGE_HEIGHT );
	gradient.addColorStop( 0, "#3a4f7a" );
	gradient.addColorStop( 1, "#c27a4a" );

	ctx.fillStyle = gradient;
	ctx.fillRect( 0, 0, IMAGE_WIDTH, IMAGE_HEIGHT );

	// 拡大したときに画素が見分けられるよう、32px ごとの格子を引く
	ctx.strokeStyle = "rgba( 255, 255, 255, 0.15 )";
	ctx.lineWidth = 1;

	for ( let x = 0; x <= IMAGE_WIDTH; x += 32 ) {

		ctx.beginPath();
		ctx.moveTo( x + 0.5, 0 );
		ctx.lineTo( x + 0.5, IMAGE_HEIGHT );
		ctx.stroke();

	}

	for ( let y = 0; y <= IMAGE_HEIGHT; y += 32 ) {

		ctx.beginPath();
		ctx.moveTo( 0, y + 0.5 );
		ctx.lineTo( IMAGE_WIDTH, y + 0.5 );
		ctx.stroke();

	}

	ctx.fillStyle = "#e8d06a";
	ctx.beginPath();
	ctx.arc( 180, 150, 70, 0, Math.PI * 2 );
	ctx.fill();

	ctx.fillStyle = "#2d2d2d";
	ctx.fillRect( 360, 200, 200, 140 );

	ctx.fillStyle = "#f0f0f0";
	ctx.font = "bold 48px sans-serif";
	ctx.fillText( "uipower", 60, 340 );

	return canvas;

};

let image: HTMLCanvasElement | null = null;

// 図柄は 1 度だけ描いて使い回す
const getImage = () => {

	if ( image === null ) {

		image = createImage();

	}

	return image;

};

const drawImage = ( ctx: CanvasRenderingContext2D ) => {

	ctx.drawImage( getImage(), 0, 0 );

};

/*-------------------------------
	Stories
-------------------------------*/

export const Basic: Story = {
	args: { contentWidth: IMAGE_WIDTH, contentHeight: IMAGE_HEIGHT, draw: drawImage },
};

const INITIAL_BOXES: OverlayBox[] = [
	{ id: "sun", x: 100, y: 70, width: 160, height: 160, label: "Sun" },
	{ id: "block", x: 360, y: 200, width: 200, height: 140, label: "Block" },
	{ id: "title", x: 50, y: 290, width: 200, height: 70 },
];

// 枠と選びは使う側が持つので、ストーリーでも state で持って動かせるようにする
const BoxesStory = () => {

	const [ boxes, setBoxes ] = useState( INITIAL_BOXES );
	const [ selectedBoxId, setSelectedBoxId ] = useState<string | undefined>( "sun" );

	// 値の丸めは使う側が行う。ここでは画素の単位へ丸める
	const onChangeBox = useCallback( ( id: string, rect: { x: number; y: number; width: number; height: number } ) => {

		setBoxes( ( prev ) => {

			const next: OverlayBox[] = [];

			for ( const box of prev ) {

				if ( box.id !== id ) {

					next.push( box );
					continue;

				}

				next.push( {
					...box,
					x: Math.round( rect.x ),
					y: Math.round( rect.y ),
					width: Math.round( rect.width ),
					height: Math.round( rect.height ),
				} );

			}

			return next;

		} );

	}, [] );

	return <Viewport
		contentWidth={IMAGE_WIDTH}
		contentHeight={IMAGE_HEIGHT}
		draw={drawImage}
		boxes={boxes}
		selectedBoxId={selectedBoxId}
		onSelectBox={setSelectedBoxId}
		onChangeBox={onChangeBox}
	/>;

};

export const Boxes: Story = {
	args: { contentWidth: IMAGE_WIDTH, contentHeight: IMAGE_HEIGHT, draw: drawImage },
	render: () => <BoxesStory />,
};

const INITIAL_PATHS: OverlayPath[] = [
	{ id: "region", closed: true, fill: "color-mix(in srgb, var(--or-accent) 25%, transparent)", points: [ { x: 90, y: 90 }, { x: 270, y: 60 }, { x: 300, y: 220 }, { x: 150, y: 250 } ] },
	{ id: "guide", line: "dashed", points: [ { x: 340, y: 60 }, { x: 440, y: 120 }, { x: 540, y: 60 }, { x: 600, y: 160 } ] },
	{ id: "outline", closed: true, line: "dashed", points: [ { x: 360, y: 200 }, { x: 560, y: 200 }, { x: 560, y: 340 }, { x: 360, y: 340 } ] },
];

// 折れ線・多角形は、線の近く（閉じた形は中も）を押すと選べる
const PathsStory = () => {

	const [ selectedPathId, setSelectedPathId ] = useState<string | undefined>( "region" );

	return <Viewport
		contentWidth={IMAGE_WIDTH}
		contentHeight={IMAGE_HEIGHT}
		draw={drawImage}
		paths={INITIAL_PATHS}
		selectedPathId={selectedPathId}
		onSelectPath={setSelectedPathId}
	/>;

};

export const Paths: Story = {
	args: { contentWidth: IMAGE_WIDTH, contentHeight: IMAGE_HEIGHT, draw: drawImage },
	render: () => <PathsStory />,
};

type Vertex = {
	id: string;
	x: number;
	y: number;
};

const INITIAL_VERTICES: Vertex[] = [
	{ id: "a", x: 120, y: 80 },
	{ id: "b", x: 420, y: 60 },
	{ id: "c", x: 520, y: 300 },
	{ id: "d", x: 200, y: 330 },
];

// 辺の中点の id は両隣の頂点の id から作る。押した中点はその id のまま頂点になるので、押した id で続けて動かせる
const midpointId = ( a: Vertex, b: Vertex ) => {

	return `${a.id}+${b.id}`;

};

// 頂点と、辺の中点（subtle）を重ねる点の並びにする
const toOverlayPoints = ( vertices: Vertex[] ) => {

	const points: OverlayPoint[] = [];

	for ( let i = 0; i < vertices.length; i ++ ) {

		const vertex = vertices[ i ];
		const next = vertices[ ( i + 1 ) % vertices.length ];

		points.push( vertex );
		points.push( { id: midpointId( vertex, next ), x: ( vertex.x + next.x ) / 2, y: ( vertex.y + next.y ) / 2, variant: "subtle" } );

	}

	return points;

};

// 多角形の頂点を点で動かし、辺の中点を押すと頂点を足す
const PolygonStory = () => {

	const [ vertices, setVertices ] = useState( INITIAL_VERTICES );
	const [ selectedPointId, setSelectedPointId ] = useState<string | undefined>( "a" );

	const points = useMemo( () => toOverlayPoints( vertices ), [ vertices ] );
	const paths = useMemo<OverlayPath[]>( () => [ { id: "polygon", closed: true, points: vertices } ], [ vertices ] );

	const onSelectPoint = useCallback( ( id: string | undefined ) => {

		setSelectedPointId( id );

		if ( id === undefined ) return;

		// 中点を押したら、その辺の間に同じ id の頂点を足す
		setVertices( ( prev ) => {

			const next: Vertex[] = [];

			for ( let i = 0; i < prev.length; i ++ ) {

				const vertex = prev[ i ];
				const following = prev[ ( i + 1 ) % prev.length ];

				next.push( vertex );

				if ( midpointId( vertex, following ) === id ) {

					next.push( { id, x: ( vertex.x + following.x ) / 2, y: ( vertex.y + following.y ) / 2 } );

				}

			}

			return next;

		} );

	}, [] );

	const onChangePoint = useCallback( ( id: string, position: { x: number; y: number } ) => {

		setVertices( ( prev ) => {

			const next: Vertex[] = [];

			for ( const vertex of prev ) {

				if ( vertex.id !== id ) {

					next.push( vertex );
					continue;

				}

				next.push( { id, x: Math.round( position.x ), y: Math.round( position.y ) } );

			}

			return next;

		} );

	}, [] );

	return <Viewport
		contentWidth={IMAGE_WIDTH}
		contentHeight={IMAGE_HEIGHT}
		draw={drawImage}
		paths={paths}
		selectedPathId="polygon"
		points={points}
		selectedPointId={selectedPointId}
		onSelectPoint={onSelectPoint}
		onChangePoint={onChangePoint}
	/>;

};

export const Polygon: Story = {
	args: { contentWidth: IMAGE_WIDTH, contentHeight: IMAGE_HEIGHT, draw: drawImage },
	render: () => <PolygonStory />,
};
