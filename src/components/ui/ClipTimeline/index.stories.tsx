import { useState } from 'react';

import { ListItem } from '../ListItem';

import { ClipTimeline, type ClipRange, type ClipTimelineTrack } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps, ReactNode } from 'react';

const TRACKS: ClipTimelineTrack[] = [
	{ id: 'bgm', clips: [
		{ id: 'bgm-1', start: 0, length: 12, label: 'BGM intro' },
		{ id: 'bgm-2', start: 12, length: 18, label: 'BGM main' },
	] },
	{ id: 'se', clips: [
		{ id: 'se-1', start: 3, length: 1.5, label: 'Hit' },
		{ id: 'se-2', start: 9, length: 2, label: 'Whoosh' },
		{ id: 'se-3', start: 20, length: 1, label: 'Hit' },
	] },
	{ id: 'text', clips: [
		{ id: 'text-1', start: 2, length: 6, label: 'Title' },
		{ id: 'text-2', start: 14, length: 8, label: 'Credit' },
	] },
];

// 帯の範囲を差し替えたトラックの一覧を返す
const replaceClip = ( tracks: ClipTimelineTrack[], trackId: string, clipId: string, range: ClipRange ) => {

	const nextTracks: ClipTimelineTrack[] = [];

	for ( const track of tracks ) {

		if ( track.id !== trackId ) {

			nextTracks.push( track );

			continue;

		}

		const clips = [];

		for ( const clip of track.clips ) {

			if ( clip.id === clipId ) {

				clips.push( { ...clip, start: range.start, length: range.length } );

			} else {

				clips.push( clip );

			}

		}

		nextTracks.push( { ...track, clips } );

	}

	return nextTracks;

};

// 再生位置・選び・帯の範囲は呼び出し側が持つ制御コンポーネントなので、story 側で状態を持たせて操作できるようにする
const ClipTimelineSample = ( props: ComponentProps<typeof ClipTimeline> ) => {

	const [ currentTime, setCurrentTime ] = useState( props.currentTime );
	const [ tracks, setTracks ] = useState( props.tracks );
	const [ selectedClipId, setSelectedClipId ] = useState( props.selectedClipId );

	const onChangeClip = ( trackId: string, clipId: string, range: ClipRange ) => {

		setTracks( ( prev ) => replaceClip( prev, trackId, clipId, range ) );

	};

	// トラックの名前は左に並べた一覧で出す。目盛りの段のぶん、一覧の先頭を空ける
	const nameElms: ReactNode[] = [ <ListItem key="ruler" /> ];

	for ( const track of tracks ) {

		nameElms.push( <ListItem key={track.id}>{track.id}</ListItem> );

	}

	return <div style={{ display: 'flex' }}>
		<div style={{ width: '80px', flexShrink: 0 }}>{nameElms}</div>
		<div style={{ flex: 1, minWidth: 0 }}>
			<ClipTimeline
				{...props}
				currentTime={currentTime}
				onSeek={setCurrentTime}
				tracks={tracks}
				selectedClipId={selectedClipId}
				onSelectClip={setSelectedClipId}
				onChangeClip={onChangeClip}
			/>
		</div>
	</div>;

};

const meta = {
	title: 'ui/ClipTimeline',
	component: ClipTimeline,
	args: {
		duration: 30,
		currentTime: 7.5,
		tracks: TRACKS,
		onSeek: () => {},
		onSelectClip: () => {},
		onChangeClip: () => {},
	},
	render: ( args ) => <ClipTimelineSample {...args} />,
	decorators: [ ( Story ) => <div style={{ width: '640px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof ClipTimeline>;

export default meta;

type Story = StoryObj<typeof meta>;

// 3 トラック。ホイールで拡大縮小、Shift＋ホイールで移動、目盛りを押して再生位置を動かす
export const Basic: Story = {};

// 帯を選んだところ。帯の中のドラッグで移動、両端のつまみで伸び縮みし、ほかの帯の端と再生位置に吸い付く
export const Edit: Story = {
	args: { selectedClipId: 'se-2' },
};

const LABELED_TRACKS: ClipTimelineTrack[] = [
	{ id: 'scene', label: 'Scene', clips: [
		{ id: 'scene-1', start: 0, length: 14, label: 'Opening', movable: false, resizable: false },
		{ id: 'scene-2', start: 14, length: 16, label: 'Main', movable: false, resizable: false },
	] },
	{ id: 'camera', label: 'Camera', indent: 1, clips: [
		{ id: 'camera-1', start: 1, length: 6, label: 'Pan' },
		{ id: 'camera-2', start: 16, length: 8, label: 'Zoom' },
	] },
	{ id: 'title', label: 'Title', indent: 1, clips: [
		{ id: 'title-1', start: 2, length: 4, label: 'Fade (fixed length)', resizable: false },
	] },
	{ id: 'audio', label: 'Audio', clips: [
		{ id: 'audio-1', start: 0, length: 30, label: 'Music (fixed position)', movable: false },
	] },
];

// 名前の列と字下げ。動かせない帯（movable: false）は選べるだけで、長さを変えられない帯（resizable: false）はつまみを出さない
const LabeledSample = ( props: ComponentProps<typeof ClipTimeline> ) => {

	const [ currentTime, setCurrentTime ] = useState( props.currentTime );
	const [ tracks, setTracks ] = useState( props.tracks );
	const [ selectedClipId, setSelectedClipId ] = useState( props.selectedClipId );

	const onChangeClip = ( trackId: string, clipId: string, range: ClipRange ) => {

		setTracks( ( prev ) => replaceClip( prev, trackId, clipId, range ) );

	};

	return <ClipTimeline
		{...props}
		currentTime={currentTime}
		onSeek={setCurrentTime}
		tracks={tracks}
		selectedClipId={selectedClipId}
		onSelectClip={setSelectedClipId}
		onChangeClip={onChangeClip}
	/>;

};

export const Labels: Story = {
	args: { tracks: LABELED_TRACKS, labelWidth: 100, selectedClipId: 'title-1' },
	render: ( args ) => <LabeledSample {...args} />,
};
