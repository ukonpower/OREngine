import { useState } from 'react';

import { Block, InputBoolean, InputColor, InputNumber, InputSelect, InputSlider, InputText, Label, Panel, SegmentedControl, Vector } from '../src';

type ViewMode = 'keys' | 'curves';

// 入力部品を種類ごとの Block に分けて並べるパネル。値はこのパネルの state で持つ
export const InputsPanel = () => {

	const [ number, setNumber ] = useState( 1.5 );
	const [ integer, setInteger ] = useState( 8 );
	const [ slider, setSlider ] = useState( 0.6 );
	const [ position, setPosition ] = useState( [ 0, 1.2, - 3 ] );
	const [ text, setText ] = useState( 'OREngineCube' );
	const [ blend, setBlend ] = useState( 'normal' );
	const [ visible, setVisible ] = useState( true );
	const [ viewMode, setViewMode ] = useState<ViewMode>( 'keys' );
	const [ color, setColor ] = useState( [ 0.76, 0.29, 0 ] );

	return (
		<Panel>
			<Block label="Number" accordion={true}>
				<Label title="InputNumber">
					<InputNumber value={number} onChange={setNumber} step={0.1} />
				</Label>
				<Label title="int">
					<InputNumber value={integer} onChange={setInteger} int={true} min={0} max={16} />
				</Label>
				<Label title="InputSlider">
					<InputSlider value={slider} onChange={setSlider} min={0} max={1} step={0.01} />
				</Label>
				<Label title="Vector">
					<Vector value={position} onChange={setPosition} step={0.1} />
				</Label>
			</Block>
			<Block label="Text" accordion={true}>
				<Label title="InputText">
					<InputText value={text} onChange={setText} />
				</Label>
				<Label title="InputSelect">
					<InputSelect value={blend} onChange={setBlend} selectList={[ 'normal', 'add', 'multiply' ]} />
				</Label>
			</Block>
			<Block label="Toggle" accordion={true}>
				<Label title="InputBoolean">
					<InputBoolean checked={visible} onChange={setVisible} />
				</Label>
				<Label title="Segmented">
					<SegmentedControl
						options={[ { value: 'keys', label: 'Keys' }, { value: 'curves', label: 'Curves' } ]}
						value={viewMode}
						onChange={setViewMode}
					/>
				</Label>
			</Block>
			<Block label="Color" accordion={true}>
				<Label title="InputColor">
					<InputColor value={color} onChange={setColor} />
				</Label>
			</Block>
			<Block label="Disabled" accordion={true} defaultClose={true}>
				<Label title="InputNumber">
					<InputNumber value={number} disabled={true} />
				</Label>
				<Label title="InputText">
					<InputText value={text} disabled={true} />
				</Label>
			</Block>
		</Panel>
	);

};
